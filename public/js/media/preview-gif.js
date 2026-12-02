/**
 * Client-side thumbnail and animated preview generation.
 *
 * Frames are captured from the upload preview element and encoded as an
 * animated GIF in the browser, so no server-side transcoding is needed.
 */
// Capture a frame from the video preview player and return as a File object
// Uses the existing video preview player to avoid CORS/tainted canvas issues
export function captureVideoFrame(unusedUrl, captureTimeSeconds = 2) {
    return new Promise((resolve, reject) => {
        const video = document.getElementById('videoPreviewPlayer');
        if (!video || !video.src) {
            reject(new Error('Video preview player not found'));
            return;
        }

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');

        const captureCurrentFrame = () => {
            try {
                // Set canvas to video dimensions
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;

                // Draw the video frame to canvas
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

                // Convert canvas to blob
                canvas.toBlob((blob) => {
                    if (blob) {
                        const file = new File([blob], 'auto-thumbnail.jpg', { type: 'image/jpeg' });
                        resolve({
                            file: file,
                            width: canvas.width,
                            height: canvas.height
                        });
                    } else {
                        reject(new Error('Failed to create thumbnail blob'));
                    }
                }, 'image/jpeg', 0.85);
            } catch (error) {
                reject(error);
            }
        };

        // If video is ready, seek to the capture time
        if (video.readyState >= 2) {
            const seekTime = Math.min(captureTimeSeconds, video.duration * 0.1, video.duration - 0.5);
            const targetTime = Math.max(0, seekTime);

            if (Math.abs(video.currentTime - targetTime) < 0.5) {
                // Already at the right time, capture immediately
                captureCurrentFrame();
            } else {
                // Seek to the target time
                video.onseeked = () => {
                    video.onseeked = null;
                    captureCurrentFrame();
                };
                video.currentTime = targetTime;
            }
        } else {
            // Wait for video to load
            video.onloadeddata = () => {
                video.onloadeddata = null;
                const seekTime = Math.min(captureTimeSeconds, video.duration * 0.1, video.duration - 0.5);
                video.onseeked = () => {
                    video.onseeked = null;
                    captureCurrentFrame();
                };
                video.currentTime = Math.max(0, seekTime);
            };
        }
    });
}

// GIF Encoder - Creates animated GIFs from canvas frames
// Based on NeuQuant algorithm and LZW compression
const GIFEncoder = {
    // LZW encoding
    encode: function (width, height, frames, delay = 100) {
        const stream = [];

        // GIF Header
        this.writeString(stream, 'GIF89a');

        // Logical Screen Descriptor
        this.writeShort(stream, width);
        this.writeShort(stream, height);
        stream.push(0xF7); // Global Color Table Flag + Color Resolution + Sort Flag + Size (256 colors)
        stream.push(0x00); // Background Color Index
        stream.push(0x00); // Pixel Aspect Ratio

        // Global Color Table (256 colors)
        const colorTable = this.buildColorTable(frames);
        for (let i = 0; i < 256; i++) {
            stream.push(colorTable[i * 3] || 0);
            stream.push(colorTable[i * 3 + 1] || 0);
            stream.push(colorTable[i * 3 + 2] || 0);
        }

        // Netscape Application Extension (for looping)
        stream.push(0x21, 0xFF, 0x0B);
        this.writeString(stream, 'NETSCAPE2.0');
        stream.push(0x03, 0x01);
        this.writeShort(stream, 0); // Loop forever
        stream.push(0x00);

        // Process each frame
        for (const frameData of frames) {
            // Graphics Control Extension
            stream.push(0x21, 0xF9, 0x04);
            stream.push(0x04); // Disposal method: restore to background
            this.writeShort(stream, Math.round(delay / 10)); // Delay in 1/100ths of a second
            stream.push(0x00); // Transparent color index (none)
            stream.push(0x00);

            // Image Descriptor
            stream.push(0x2C);
            this.writeShort(stream, 0); // Left
            this.writeShort(stream, 0); // Top
            this.writeShort(stream, width);
            this.writeShort(stream, height);
            stream.push(0x00); // No local color table

            // Image Data
            const indexedPixels = this.quantizeFrame(frameData, colorTable, width, height);
            this.writeLZW(stream, indexedPixels, 8);
        }

        // GIF Trailer
        stream.push(0x3B);

        return new Uint8Array(stream);
    },

    writeString: function (stream, str) {
        for (let i = 0; i < str.length; i++) {
            stream.push(str.charCodeAt(i));
        }
    },

    writeShort: function (stream, val) {
        stream.push(val & 0xFF);
        stream.push((val >> 8) & 0xFF);
    },

    buildColorTable: function (frames) {
        // Simple color quantization - sample colors from all frames
        const colorCounts = new Map();

        for (const frame of frames) {
            for (let i = 0; i < frame.length; i += 4) {
                // Quantize to 5-bit color for grouping
                const r = frame[i] & 0xF8;
                const g = frame[i + 1] & 0xF8;
                const b = frame[i + 2] & 0xF8;
                const key = (r << 16) | (g << 8) | b;
                colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
            }
        }

        // Sort by frequency and take top 256
        const sortedColors = [...colorCounts.entries()]
            .sort((a, b) => b[1] - a[1])
            .slice(0, 256);

        const table = new Uint8Array(768);
        for (let i = 0; i < sortedColors.length; i++) {
            const color = sortedColors[i][0];
            table[i * 3] = (color >> 16) & 0xFF;
            table[i * 3 + 1] = (color >> 8) & 0xFF;
            table[i * 3 + 2] = color & 0xFF;
        }

        return table;
    },

    quantizeFrame: function (frameData, colorTable, width, height) {
        const pixels = new Uint8Array(width * height);

        for (let i = 0; i < width * height; i++) {
            const r = frameData[i * 4];
            const g = frameData[i * 4 + 1];
            const b = frameData[i * 4 + 2];

            // Find closest color in palette
            let minDist = Infinity;
            let bestIndex = 0;

            for (let j = 0; j < 256; j++) {
                const dr = r - colorTable[j * 3];
                const dg = g - colorTable[j * 3 + 1];
                const db = b - colorTable[j * 3 + 2];
                const dist = dr * dr + dg * dg + db * db;

                if (dist < minDist) {
                    minDist = dist;
                    bestIndex = j;
                    if (dist === 0) break;
                }
            }

            pixels[i] = bestIndex;
        }

        return pixels;
    },

    writeLZW: function (stream, pixels, minCodeSize) {
        stream.push(minCodeSize);

        const clearCode = 1 << minCodeSize;
        const eoiCode = clearCode + 1;

        let codeSize = minCodeSize + 1;
        let nextCode = eoiCode + 1;
        const codeTable = new Map();

        // Initialize code table
        for (let i = 0; i < clearCode; i++) {
            codeTable.set(String.fromCharCode(i), i);
        }

        let buffer = 0;
        let bufferSize = 0;
        const subBlock = [];

        const writeCode = (code) => {
            buffer |= code << bufferSize;
            bufferSize += codeSize;

            while (bufferSize >= 8) {
                subBlock.push(buffer & 0xFF);
                buffer >>= 8;
                bufferSize -= 8;

                if (subBlock.length === 255) {
                    stream.push(255);
                    for (const b of subBlock) stream.push(b);
                    subBlock.length = 0;
                }
            }
        };

        writeCode(clearCode);

        let indexBuffer = String.fromCharCode(pixels[0]);

        for (let i = 1; i < pixels.length; i++) {
            const k = String.fromCharCode(pixels[i]);
            const combined = indexBuffer + k;

            if (codeTable.has(combined)) {
                indexBuffer = combined;
            } else {
                writeCode(codeTable.get(indexBuffer));

                if (nextCode < 4096) {
                    codeTable.set(combined, nextCode++);
                    if (nextCode > (1 << codeSize) && codeSize < 12) {
                        codeSize++;
                    }
                }

                indexBuffer = k;
            }
        }

        writeCode(codeTable.get(indexBuffer));
        writeCode(eoiCode);

        // Flush remaining bits
        if (bufferSize > 0) {
            subBlock.push(buffer & 0xFF);
        }

        // Write remaining sub-block
        if (subBlock.length > 0) {
            stream.push(subBlock.length);
            for (const b of subBlock) stream.push(b);
        }

        stream.push(0x00); // Block terminator
    }
};

// Detect iOS/Safari for optimized handling
export function isIOSOrSafari() {
    const ua = navigator.userAgent;
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
    return isIOS || isSafari;
}

// Generate an animated GIF preview using the video preview player
// Captures frames from the first few seconds and creates a looping GIF
// Uses the existing video preview player to avoid CORS/tainted canvas issues
export function generatePreviewGif(unusedUrl, options = {}) {
    const isMobileOrSafari = isIOSOrSafari();
    const defaultFrameCount = isMobileOrSafari ? 5 : 8;

    const {
        frameCount = defaultFrameCount,
        startTime = 0.5,
        duration = 3,
        maxWidth = isMobileOrSafari ? 240 : 320,
        frameDelay = 150
    } = options;

    return new Promise((resolve, reject) => {
        void (async () => {
        const video = document.getElementById('videoPreviewPlayer');
        if (!video || !video.src) {
            reject(new Error('Video preview player not found'));
            return;
        }

        // Wait for video to be ready if needed
        if (video.readyState < 2) {
            await new Promise((res) => {
                video.onloadeddata = () => {
                    video.onloadeddata = null;
                    res();
                };
            });
        }

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        // Calculate scaled dimensions
        const aspectRatio = video.videoWidth / video.videoHeight;
        let width = Math.min(maxWidth, video.videoWidth);
        let height = Math.round(width / aspectRatio);

        // Ensure even dimensions
        width = width - (width % 2);
        height = height - (height % 2);

        canvas.width = width;
        canvas.height = height;

        // Calculate frame times
        const videoDuration = video.duration;
        const actualDuration = Math.min(duration, videoDuration - startTime);
        const frameInterval = actualDuration / (frameCount - 1);

        const frameTimes = [];
        for (let i = 0; i < frameCount; i++) {
            frameTimes.push(Math.min(startTime + (i * frameInterval), videoDuration - 0.1));
        }

        // Capture frames sequentially by seeking the video player
        const frames = [];
        const originalTime = video.currentTime;

        const captureFrameAtTime = (time) => {
            return new Promise((res) => {
                const onSeeked = () => {
                    video.removeEventListener('seeked', onSeeked);
                    try {
                        ctx.drawImage(video, 0, 0, width, height);
                        const imageData = ctx.getImageData(0, 0, width, height);
                        res(new Uint8Array(imageData.data));
                    } catch (error) {
                        console.warn('Frame capture failed:', error);
                        res(null);
                    }
                };
                video.addEventListener('seeked', onSeeked);
                video.currentTime = time;
            });
        };

        try {
            for (const time of frameTimes) {
                const frame = await captureFrameAtTime(time);
                if (frame) frames.push(frame);
            }

            // Restore original video position
            video.currentTime = originalTime;

            // Need at least 2 frames for a GIF
            if (frames.length < 2) {
                reject(new Error('Could not capture enough frames'));
                return;
            }

            // Generate GIF
            const gifData = GIFEncoder.encode(width, height, frames, frameDelay);
            const blob = new Blob([gifData], { type: 'image/gif' });
            const file = new File([blob], 'preview.gif', { type: 'image/gif' });

            resolve({
                file: file,
                width: width,
                height: height,
                frameCount: frames.length
            });
        } catch (error) {
            reject(new Error('Failed to generate GIF: ' + error.message));
        }
        })().catch(reject);
    });
}

// Determine if a video should be a "short" (kind 22) based on dimensions and duration
export function isVideoShort(width, height, duration = null) {
    if (!width || !height) return false;

    // Video is considered a "short" if it's vertical (height > width)
    const aspectRatio = width / height;
    const isVertical = aspectRatio < 1; // Portrait orientation

    // If duration is provided, also check if it's under 60 seconds
    // A short must be vertical AND (if duration is known) under 60 seconds
    if (duration !== null && duration > 0) {
        return isVertical && duration <= 60;
    }

    // If no duration, just check orientation
    return isVertical;
}

// Validate that a video file is vertical (for Create Short modal validation)
export function validateVideoIsVertical(file) {
    return new Promise((resolve) => {
        const video = document.createElement('video');
        video.preload = 'metadata';

        video.onloadedmetadata = function () {
            URL.revokeObjectURL(video.src);
            const isVertical = video.videoHeight > video.videoWidth;
            resolve(isVertical);
        };

        video.onerror = function () {
            URL.revokeObjectURL(video.src);
            // On error, allow upload (let the normal processing handle it)
            resolve(true);
        };

        video.src = URL.createObjectURL(file);
    });
}
