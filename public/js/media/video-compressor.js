/**
 * Browser-side video compression and calibration.
 *
 * Compresses local files before upload with MediaRecorder; calibration
 * compares expected and actual output size so later runs pick better
 * bitrate/resolution settings.
 */
export const VideoCompressor = {
    isAvailable: true,
    compressionInProgress: false,
    calibrationData: null,
    currentMimeType: null,

    async compressVideo(file, options = {}) {
        const { maxSizeMB = 100, onProgress = () => { }, cropToPortrait = false } = options;
        this.cropToPortrait = cropToPortrait; // Store for use in frame drawing

        if (this.compressionInProgress) {
            throw new Error('Compression already in progress');
        }

        const fileSizeMB = file.size / (1024 * 1024);

        // If file is already small enough AND doesn't need cropping, return it
        if (fileSizeMB <= maxSizeMB && !cropToPortrait) {
            console.log('File already meets size requirements');
            return file;
        }

        // If we need cropping, force processing even for small files
        if (cropToPortrait) {
            console.log('File needs cropping to portrait - will process regardless of size');
        }

        this.compressionInProgress = true;
        this.calibrationData = null;

        try {
            onProgress({ stage: 'analyzing', progress: 5 });

            // Get video metadata first
            const metadata = await this.getVideoMetadata(file);
            if (!metadata) {
                throw new Error('Could not read video metadata');
            }

            // Analyze video complexity for better compression predictions
            const complexity = await this.analyzeVideoComplexity(file, metadata);
            metadata.complexity = complexity;

            // Select optimal codec based on browser support and efficiency
            const codecInfo = this.selectOptimalCodec();
            console.log(`Selected codec: ${codecInfo.name} (${codecInfo.mimeType})`);

            // Calculate initial compression settings
            let compressionSettings = this.calculateCompressionSettings(
                fileSizeMB,
                maxSizeMB,
                metadata,
                codecInfo
            );

            onProgress({
                stage: 'preparing',
                progress: 10,
                originalSize: file.size,
                quality: compressionSettings.quality
            });

            // For large files (>500MB), do a calibration pass first
            const needsCalibration = fileSizeMB > 500;
            if (needsCalibration) {
                onProgress({
                    stage: 'calibrating',
                    progress: 12,
                    message: 'Calibrating compression settings...'
                });

                const calibrationResult = await this.runCalibrationPass(
                    file,
                    compressionSettings,
                    metadata,
                    codecInfo
                );

                if (calibrationResult.adjustmentFactor !== 1.0) {
                    console.log(`Calibration adjustment: ${calibrationResult.adjustmentFactor.toFixed(3)}x`);
                    compressionSettings = this.applyCalibration(
                        compressionSettings,
                        calibrationResult,
                        maxSizeMB,
                        metadata
                    );
                }
            }

            // Perform main compression with adaptive bitrate monitoring
            const compressedBlob = await this.performAdaptiveCompression(
                file,
                compressionSettings,
                metadata,
                codecInfo,
                maxSizeMB,
                onProgress
            );

            let compressedSizeMB = compressedBlob.size / (1024 * 1024);
            console.log(`Compressed blob size: ${compressedBlob.size} bytes (${compressedSizeMB.toFixed(2)} MB)`);

            // If still too large, use intelligent retry with adjusted parameters
            if (compressedSizeMB > maxSizeMB) {
                const retryResult = await this.intelligentRetry(
                    file,
                    compressedSizeMB,
                    maxSizeMB,
                    metadata,
                    codecInfo,
                    compressionSettings,
                    onProgress
                );

                if (retryResult) {
                    return retryResult;
                }

                throw new Error(
                    `Unable to compress video to under ${maxSizeMB}MB. ` +
                    `Final size: ${compressedSizeMB.toFixed(1)}MB. ` +
                    `Consider using a shorter video or lower resolution.`
                );
            }

            const mimeType = this.currentMimeType || codecInfo.mimeType.split(';')[0];
            const extension = mimeType.includes('mp4') ? '.mp4' : '.webm';

            const compressedFile = new File(
                [compressedBlob],
                file.name.replace(/\.[^/.]+$/, extension),
                { type: mimeType }
            );

            onProgress({
                stage: 'complete',
                progress: 100,
                originalSize: file.size,
                compressedSize: compressedFile.size,
                compressionRatio: compressedFile.size / file.size,
                quality: compressionSettings.quality,
                outputFormat: mimeType
            });

            return compressedFile;

        } catch (error) {
            console.error('Video compression failed:', error);
            throw error;
        } finally {
            this.compressionInProgress = false;
            this.currentMimeType = null;
            this.calibrationData = null;
            window.userSelectedQuality = null;
        }
    },

    // Analyze video complexity by sampling frames
    async analyzeVideoComplexity(file, metadata) {
        return new Promise((resolve) => {
            const video = document.createElement('video');
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');

            video.muted = true;
            video.preload = 'auto';

            const videoUrl = URL.createObjectURL(file);
            let complexityScores = [];
            let samplesCollected = 0;
            const targetSamples = Math.min(10, Math.max(3, Math.floor(metadata.duration / 30)));
            const sampleInterval = metadata.duration / (targetSamples + 1);

            video.onloadeddata = async () => {
                canvas.width = Math.min(320, video.videoWidth);
                canvas.height = Math.round(canvas.width * (video.videoHeight / video.videoWidth));

                const collectSample = () => {
                    return new Promise((res) => {
                        if (samplesCollected >= targetSamples) {
                            res();
                            return;
                        }

                        const seekTime = sampleInterval * (samplesCollected + 1);
                        video.currentTime = Math.min(seekTime, metadata.duration - 0.5);

                        video.onseeked = () => {
                            try {
                                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                                const complexity = this.calculateFrameComplexity(imageData);
                                complexityScores.push(complexity);
                            } catch (e) {
                                console.warn('Frame analysis error:', e);
                            }
                            samplesCollected++;
                            res();
                        };
                    });
                };

                // Collect samples sequentially
                for (let i = 0; i < targetSamples; i++) {
                    await collectSample();
                }

                URL.revokeObjectURL(videoUrl);
                video.remove();

                if (complexityScores.length === 0) {
                    resolve({ score: 0.5, type: 'unknown' });
                    return;
                }

                // Calculate average complexity
                const avgComplexity = complexityScores.reduce((a, b) => a + b, 0) / complexityScores.length;
                const variance = complexityScores.reduce((sum, c) => sum + Math.pow(c - avgComplexity, 2), 0) / complexityScores.length;

                // Classify video type
                let type = 'mixed';
                if (avgComplexity < 0.2 && variance < 0.01) {
                    type = 'static'; // Screencast, presentation
                } else if (avgComplexity > 0.6 || variance > 0.05) {
                    type = 'dynamic'; // Action, sports, fast motion
                } else if (avgComplexity < 0.4) {
                    type = 'talking-head'; // Vlogs, interviews
                }

                console.log(`Video complexity: ${avgComplexity.toFixed(3)} (${type}), variance: ${variance.toFixed(4)}`);

                resolve({
                    score: avgComplexity,
                    variance: variance,
                    type: type,
                    samples: complexityScores.length
                });
            };

            video.onerror = () => {
                URL.revokeObjectURL(videoUrl);
                resolve({ score: 0.5, type: 'unknown' });
            };

            // Timeout after 15 seconds
            setTimeout(() => {
                if (complexityScores.length > 0) {
                    URL.revokeObjectURL(videoUrl);
                    const avgComplexity = complexityScores.reduce((a, b) => a + b, 0) / complexityScores.length;
                    resolve({ score: avgComplexity, type: 'unknown', samples: complexityScores.length });
                } else {
                    resolve({ score: 0.5, type: 'unknown' });
                }
            }, 15000);

            video.src = videoUrl;
        });
    },

    // Calculate complexity of a single frame using edge detection approximation
    calculateFrameComplexity(imageData) {
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        let totalDiff = 0;
        let samples = 0;

        // Sample pixels and calculate local variance (edge detection approximation)
        const step = 4; // Sample every 4th pixel for speed
        for (let y = 1; y < height - 1; y += step) {
            for (let x = 1; x < width - 1; x += step) {
                const idx = (y * width + x) * 4;
                const idxRight = (y * width + x + 1) * 4;
                const idxDown = ((y + 1) * width + x) * 4;

                // Calculate luminance differences
                const lum = data[idx] * 0.299 + data[idx + 1] * 0.587 + data[idx + 2] * 0.114;
                const lumRight = data[idxRight] * 0.299 + data[idxRight + 1] * 0.587 + data[idxRight + 2] * 0.114;
                const lumDown = data[idxDown] * 0.299 + data[idxDown + 1] * 0.587 + data[idxDown + 2] * 0.114;

                totalDiff += Math.abs(lum - lumRight) + Math.abs(lum - lumDown);
                samples++;
            }
        }

        // Normalize to 0-1 range (255 * 2 is max possible diff per sample)
        return Math.min(1, (totalDiff / samples) / 100);
    },

    // Check if browser supports iOS-compatible encoding (H.264/MP4)
    checkiOSCompatibility() {
        const h264Types = [
            'video/mp4;codecs="avc1.64001F"',
            'video/mp4;codecs="avc1.640028"',
            'video/mp4;codecs="avc1.4D401F"',
            'video/mp4;codecs="avc1.4D4028"',
            'video/mp4;codecs="avc1.42E01E"',
            'video/mp4;codecs="avc1.42001E"',
            'video/mp4;codecs=avc1',
            'video/mp4'
        ];

        for (const type of h264Types) {
            if (MediaRecorder.isTypeSupported(type)) {
                return { supported: true, codec: type };
            }
        }

        return { supported: false, codec: null };
    },

    // Select optimal codec based on browser support and compatibility
    // Prioritizes H.264/MP4 for universal playback (iOS, Android, web)
    selectOptimalCodec() {
        const codecs = [
            // H.264 High Profile - best quality H.264, widely supported
            { name: 'H.264 High', mimeType: 'video/mp4;codecs="avc1.64001F"', efficiency: 1.2, iosCompatible: true },
            { name: 'H.264 High', mimeType: 'video/mp4;codecs="avc1.640028"', efficiency: 1.2, iosCompatible: true },
            // H.264 Main Profile
            { name: 'H.264 Main', mimeType: 'video/mp4;codecs="avc1.4D401F"', efficiency: 1.1, iosCompatible: true },
            { name: 'H.264 Main', mimeType: 'video/mp4;codecs="avc1.4D4028"', efficiency: 1.1, iosCompatible: true },
            // H.264 Baseline - most compatible across all devices
            { name: 'H.264 Baseline', mimeType: 'video/mp4;codecs="avc1.42E01E"', efficiency: 1.0, iosCompatible: true },
            { name: 'H.264 Baseline', mimeType: 'video/mp4;codecs="avc1.42001E"', efficiency: 1.0, iosCompatible: true },
            { name: 'H.264', mimeType: 'video/mp4;codecs=avc1', efficiency: 1.0, iosCompatible: true },
            { name: 'H.264', mimeType: 'video/mp4', efficiency: 1.0, iosCompatible: true },
            // WebM/VP9 fallback only if H.264 not available (won't play on iOS)
            { name: 'VP9', mimeType: 'video/webm;codecs=vp9', efficiency: 1.4, iosCompatible: false },
            { name: 'VP8', mimeType: 'video/webm;codecs=vp8', efficiency: 0.9, iosCompatible: false },
            { name: 'WebM', mimeType: 'video/webm', efficiency: 0.85, iosCompatible: false }
        ];

        for (const codec of codecs) {
            if (MediaRecorder.isTypeSupported(codec.mimeType)) {
                const isIosCompatible = codec.iosCompatible !== false;
                console.log(`Selected codec: ${codec.name} (${codec.mimeType})`);
                console.log(`iOS compatible: ${isIosCompatible}`);

                // Store iOS compatibility flag for UI warnings
                this.lastCodecIosCompatible = isIosCompatible;

                if (!isIosCompatible) {
                    console.warn('WARNING: This browser does not support H.264 encoding.');
                    console.warn('Compressed videos will be in WebM format which may not play on iOS devices.');
                    console.warn('For iOS-compatible uploads, use Chrome on Windows or macOS.');
                }

                return codec;
            }
        }

        // Ultimate fallback - warn about compatibility
        console.warn('No H.264 codec available, falling back to WebM (will not play on iOS)');
        this.lastCodecIosCompatible = false;
        return { name: 'Default', mimeType: 'video/webm', efficiency: 0.8, iosCompatible: false };
    },

    calculateCompressionSettings(fileSizeMB, maxSizeMB, metadata, codecInfo) {
        const duration = metadata.duration;
        const complexity = metadata.complexity || { score: 0.5, type: 'mixed' };

        let settings = {
            quality: 'high',
            scale: 1,
            fps: 30,
            bitrate: 2000000
        };

        // Always use high quality - UI no longer allows selection
        const userQuality = window.userSelectedQuality || window.suggestedCompressionQuality || 'high';

        // Codec efficiency adjustment
        const codecEfficiency = codecInfo.efficiency || 1.0;

        // Calculate required compression ratio
        const compressionRatio = fileSizeMB / maxSizeMB;

        // Improved quality tiers with better scaling for large files
        const getQualitySettings = (quality, sizeMB, complexity) => {
            // Base quality parameters - improved for large files
            const qualityBase = {
                'ultra-low': {
                    scaleMin: 0.20, scaleMax: 0.45,
                    fpsMin: 15, fpsMax: 24,
                    bitrateMultiplier: 0.5
                },
                'low': {
                    scaleMin: 0.28, scaleMax: 0.55,
                    fpsMin: 20, fpsMax: 30,
                    bitrateMultiplier: 0.65
                },
                'medium': {
                    scaleMin: 0.35, scaleMax: 0.70,
                    fpsMin: 24, fpsMax: 30,
                    bitrateMultiplier: 0.8
                },
                'high': {
                    scaleMin: 0.45, scaleMax: 0.90,
                    fpsMin: 24, fpsMax: 30,
                    bitrateMultiplier: 1.0
                }
            };

            const params = qualityBase[quality] || qualityBase['medium'];

            // Scale based on file size - use logarithmic scaling for very large files
            // This prevents overly aggressive reduction for huge files
            const sizeFactorLog = Math.log10(Math.max(100, sizeMB)) / Math.log10(2000);
            const sizeFactor = Math.max(0, Math.min(1, 1 - sizeFactorLog));

            // Adjust for video complexity
            let complexityAdjust = 1.0;
            if (complexity.type === 'static') {
                complexityAdjust = 1.15; // Can use higher scale for static content
            } else if (complexity.type === 'dynamic') {
                complexityAdjust = 0.9; // Need more headroom for motion
            }

            const scale = params.scaleMin + (params.scaleMax - params.scaleMin) * sizeFactor * complexityAdjust;

            // FPS: prioritize keeping FPS high, reduce resolution instead
            let fps = params.fpsMax;
            if (sizeMB > 2000) {
                fps = Math.max(params.fpsMin, params.fpsMax - 6);
            } else if (sizeMB > 1000) {
                fps = Math.max(params.fpsMin, params.fpsMax - 3);
            }

            // Snap FPS to standard values
            if (fps >= 28) fps = 30;
            else if (fps >= 22) fps = 24;
            else if (fps >= 18) fps = 20;
            else fps = Math.max(15, Math.round(fps));

            return {
                scale: Math.max(params.scaleMin, Math.min(params.scaleMax, scale)),
                fps: fps,
                bitrateMultiplier: params.bitrateMultiplier
            };
        };

        // Calculate target size with safety margin
        const getTargetSize = (quality, sizeMB, duration) => {
            // Base targets adjusted for codec efficiency
            const baseTargets = {
                'ultra-low': 75 * codecEfficiency,
                'low': 82 * codecEfficiency,
                'medium': 88 * codecEfficiency,
                'high': 94 * codecEfficiency
            };

            let targetSize = baseTargets[quality] || 85;

            // Safety margin based on file size (larger files need more margin)
            const safetyMargin = Math.max(0.90, 0.98 - (sizeMB / 20000));
            targetSize *= safetyMargin;

            // Duration-based adjustment
            if (duration > 7200) { // > 2 hours
                targetSize *= 0.92;
            } else if (duration > 3600) { // > 1 hour
                targetSize *= 0.95;
            } else if (duration > 1800) { // > 30 min
                targetSize *= 0.97;
            }

            return Math.min(maxSizeMB * 0.98, Math.floor(targetSize));
        };

        // Improved bitrate calculation
        const calculateOptimalBitrate = (targetSizeMB, duration, scale, complexity) => {
            const audioBitrate = 64000; // 64 kbps
            const audioSizeMB = (audioBitrate * duration) / (8 * 1024 * 1024);
            const videoTargetSizeMB = Math.max(targetSizeMB - audioSizeMB, targetSizeMB * 0.85);

            // Base bitrate calculation
            const baseBitrate = (videoTargetSizeMB * 8 * 1024 * 1024) / duration;

            // MediaRecorder compensation - learned from actual behavior
            // VP9 is more predictable, H.264 varies more
            let compensation;
            if (codecInfo.name.includes('VP9')) {
                compensation = 1.3 + (0.4 * (1 - codecEfficiency));
            } else if (codecInfo.name.includes('H.264')) {
                // H.264 in MediaRecorder often overshoots by 1.5-2.5x
                compensation = 1.8 + (fileSizeMB / 3000);
            } else {
                compensation = 2.2 + (fileSizeMB / 2500);
            }

            // Apply calibration data if available
            if (this.calibrationData && this.calibrationData.adjustmentFactor) {
                compensation *= this.calibrationData.adjustmentFactor;
            }

            // Complexity adjustment
            let complexityMultiplier = 1.0;
            if (complexity.type === 'static') {
                complexityMultiplier = 0.7; // Static content compresses better
            } else if (complexity.type === 'dynamic') {
                complexityMultiplier = 1.2; // Dynamic content needs more bits
            } else if (complexity.type === 'talking-head') {
                complexityMultiplier = 0.85;
            }

            const compensatedBitrate = baseBitrate * compensation * complexityMultiplier;

            // Resolution-based bounds
            const pixels = Math.pow(scale, 2); // Approximate pixel ratio
            const minBitrate = pixels * 300000; // Minimum quality floor
            const maxBitrate = pixels * 8000000; // Reasonable maximum

            return Math.max(minBitrate, Math.min(maxBitrate, compensatedBitrate));
        };

        // Apply calculations
        const qualitySettings = getQualitySettings(userQuality, fileSizeMB, complexity);
        const targetSizeMB = getTargetSize(userQuality, fileSizeMB, duration);

        settings.quality = userQuality;
        settings.scale = qualitySettings.scale;
        settings.fps = qualitySettings.fps;
        settings.bitrate = calculateOptimalBitrate(
            targetSizeMB,
            duration,
            settings.scale,
            complexity
        );

        // Apply extreme compression ratio adjustments (but less aggressive than before)
        if (compressionRatio > 30) {
            settings.scale *= 0.88;
            settings.bitrate *= 0.7;
            console.log('Applied extreme compression adjustment (>30x ratio)');
        } else if (compressionRatio > 20) {
            settings.scale *= 0.92;
            settings.bitrate *= 0.8;
        } else if (compressionRatio > 10) {
            settings.scale *= 0.96;
            settings.bitrate *= 0.9;
        }

        // Ensure minimum quality thresholds
        const minScale = userQuality === 'ultra-low' ? 0.18 : 0.25;
        settings.scale = Math.max(minScale, settings.scale);

        // CRITICAL: Verify expected output size is under target and adjust if needed
        const audioBitrate = 64000; // 64 kbps audio
        const audioSizeMB = (audioBitrate * duration) / (8 * 1024 * 1024);

        const calculateExpectedSize = (bitrate) => {
            const videoBitrateMbps = bitrate / 1000000;
            const videoSizeMB = (videoBitrateMbps * duration * 1000000) / (8 * 1024 * 1024);
            return videoSizeMB + audioSizeMB;
        };

        let expectedSizeMB = calculateExpectedSize(settings.bitrate);
        const hardLimit = maxSizeMB * 0.95; // 95MB for 100MB target - leave safety margin
        let adjustmentIterations = 0;

        // If expected size exceeds target, reduce bitrate iteratively
        while (expectedSizeMB > hardLimit && adjustmentIterations < 10) {
            const reduction = hardLimit / expectedSizeMB;
            settings.bitrate = Math.round(settings.bitrate * reduction * 0.92); // Extra 8% safety
            expectedSizeMB = calculateExpectedSize(settings.bitrate);
            adjustmentIterations++;
            console.log(`Bitrate adjustment ${adjustmentIterations}: ${(settings.bitrate / 1000000).toFixed(2)} Mbps → expected ${expectedSizeMB.toFixed(1)}MB`);
        }

        // If still over after iterations, also reduce scale
        if (expectedSizeMB > hardLimit) {
            settings.scale *= 0.85;
            settings.scale = Math.max(minScale, settings.scale);
            settings.bitrate = Math.round(settings.bitrate * 0.8);
            expectedSizeMB = calculateExpectedSize(settings.bitrate);
            console.log(`Applied additional scale reduction: ${(settings.scale * 100).toFixed(0)}%`);
        }

        // Final safety check - set absolute maximum bitrate based on duration
        const absoluteMaxBitrate = ((hardLimit - audioSizeMB) * 8 * 1024 * 1024) / duration;
        if (settings.bitrate > absoluteMaxBitrate) {
            settings.bitrate = Math.round(absoluteMaxBitrate * 0.9);
            expectedSizeMB = calculateExpectedSize(settings.bitrate);
            console.log(`Applied absolute max bitrate cap: ${(settings.bitrate / 1000000).toFixed(2)} Mbps`);
        }

        console.log(`=== Compression Settings ===`);
        console.log(`Input: ${fileSizeMB.toFixed(1)}MB (${formatDuration(Math.floor(duration))})`);
        console.log(`Target: ${targetSizeMB}MB (hard limit: ${hardLimit.toFixed(0)}MB) | Compression ratio: ${compressionRatio.toFixed(1)}x`);
        console.log(`Quality: ${userQuality} | Scale: ${(settings.scale * 100).toFixed(0)}% | FPS: ${settings.fps}`);
        console.log(`Codec: ${codecInfo.name} (efficiency: ${codecInfo.efficiency}x)`);
        console.log(`Complexity: ${complexity.score.toFixed(2)} (${complexity.type})`);
        console.log(`Bitrate: ${(settings.bitrate / 1000000).toFixed(2)} Mbps`);
        console.log(`Expected output: ~${expectedSizeMB.toFixed(1)}MB (${adjustmentIterations > 0 ? adjustmentIterations + ' adjustments made' : 'no adjustments needed'})`);

        settings.metrics = {
            inputSize: fileSizeMB,
            targetSize: targetSizeMB,
            compressionRatio,
            codecEfficiency,
            complexity: complexity,
            expectedSize: expectedSizeMB
        };

        return settings;
    },

    // Run a short calibration pass to measure actual encoder behavior
    async runCalibrationPass(file, settings, metadata, codecInfo) {
        return new Promise((resolve) => {
            const video = document.createElement('video');
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d', { alpha: false });

            video.muted = true;
            video.playsInline = true;

            const videoUrl = URL.createObjectURL(file);
            const calibrationDuration = Math.min(10, metadata.duration * 0.05); // 5% of video or 10 seconds max
            let totalBytes = 0;
            let elapsedTime = 0;

            video.onloadedmetadata = async () => {
                const targetWidth = Math.round(video.videoWidth * settings.scale);
                const targetHeight = Math.round(video.videoHeight * settings.scale);
                canvas.width = targetWidth % 2 === 0 ? targetWidth : targetWidth - 1;
                canvas.height = targetHeight % 2 === 0 ? targetHeight : targetHeight - 1;

                const stream = canvas.captureStream(settings.fps);

                try {
                    const mediaRecorder = new MediaRecorder(stream, {
                        mimeType: codecInfo.mimeType,
                        videoBitsPerSecond: settings.bitrate
                    });

                    mediaRecorder.ondataavailable = (e) => {
                        if (e.data && e.data.size > 0) {
                            totalBytes += e.data.size;
                        }
                    };

                    mediaRecorder.start(500); // Collect data every 500ms

                    // Seek to middle of video for representative sample
                    video.currentTime = Math.max(0, (metadata.duration / 2) - (calibrationDuration / 2));

                    await video.play();

                    const startTime = Date.now();
                    const frameInterval = 1000 / settings.fps;
                    let lastFrameTime = 0;

                    const drawLoop = (timestamp) => {
                        elapsedTime = (Date.now() - startTime) / 1000;

                        if (elapsedTime >= calibrationDuration || video.ended) {
                            video.pause();
                            mediaRecorder.stop();

                            setTimeout(() => {
                                URL.revokeObjectURL(videoUrl);

                                // Calculate actual vs expected bitrate
                                const actualBitrate = (totalBytes * 8) / elapsedTime;
                                const expectedBitrate = settings.bitrate;
                                const adjustmentFactor = actualBitrate / expectedBitrate;

                                console.log(`Calibration: ${elapsedTime.toFixed(1)}s sampled`);
                                console.log(`Expected bitrate: ${(expectedBitrate / 1000000).toFixed(2)} Mbps`);
                                console.log(`Actual bitrate: ${(actualBitrate / 1000000).toFixed(2)} Mbps`);
                                console.log(`Adjustment factor: ${adjustmentFactor.toFixed(3)}x`);

                                this.calibrationData = {
                                    adjustmentFactor: adjustmentFactor,
                                    sampleDuration: elapsedTime,
                                    actualBitrate: actualBitrate
                                };

                                resolve(this.calibrationData);
                            }, 200);
                            return;
                        }

                        if (timestamp - lastFrameTime >= frameInterval) {
                            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                            lastFrameTime = timestamp;
                        }

                        requestAnimationFrame(drawLoop);
                    };

                    requestAnimationFrame(drawLoop);

                } catch (e) {
                    console.warn('Calibration failed:', e);
                    URL.revokeObjectURL(videoUrl);
                    resolve({ adjustmentFactor: 1.0 });
                }
            };

            video.onerror = () => {
                URL.revokeObjectURL(videoUrl);
                resolve({ adjustmentFactor: 1.0 });
            };

            // Timeout
            setTimeout(() => {
                if (!this.calibrationData) {
                    URL.revokeObjectURL(videoUrl);
                    resolve({ adjustmentFactor: 1.0 });
                }
            }, 20000);

            video.src = videoUrl;
        });
    },

    // Apply calibration results to adjust settings
    applyCalibration(settings, calibration, maxSizeMB, metadata) {
        if (!calibration || calibration.adjustmentFactor === 1.0) {
            return settings;
        }

        const newSettings = { ...settings };

        // If actual output is higher than expected, reduce bitrate
        if (calibration.adjustmentFactor > 1.1) {
            const reduction = 1 / calibration.adjustmentFactor;
            newSettings.bitrate = Math.round(settings.bitrate * reduction * 0.95); // Extra 5% safety
            console.log(`Calibration: Reducing bitrate by ${((1 - reduction) * 100).toFixed(1)}%`);
        }
        // If actual output is lower, we can increase quality slightly
        else if (calibration.adjustmentFactor < 0.85) {
            const increase = Math.min(1.2, 1 / calibration.adjustmentFactor);
            newSettings.bitrate = Math.round(settings.bitrate * increase * 0.9);
            console.log(`Calibration: Encoder is efficient, adjusting bitrate up by ${((increase - 1) * 100).toFixed(1)}%`);
        }

        return newSettings;
    },

    // Main compression with adaptive monitoring
    async performAdaptiveCompression(file, settings, metadata, codecInfo, maxSizeMB, onProgress) {
        return new Promise((resolve, reject) => {
            const video = document.createElement('video');
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d', {
                alpha: false,
                desynchronized: true,
                willReadFrequently: false,
                imageSmoothingEnabled: true,
                imageSmoothingQuality: 'high'
            });

            video.muted = true;
            video.playsInline = true;
            video.crossOrigin = 'anonymous';

            let videoUrl;
            try {
                videoUrl = URL.createObjectURL(file);
            } catch (error) {
                console.error('Failed to create blob URL:', error);
                reject(new Error('Failed to create video URL'));
                return;
            }

            video.onloadedmetadata = async () => {
                try {
                    let targetWidth = Math.round(video.videoWidth * settings.scale);
                    let targetHeight = Math.round(video.videoHeight * settings.scale);

                    // If cropping to portrait (9:16), calculate crop dimensions
                    if (this.cropToPortrait) {
                        const srcWidth = video.videoWidth;
                        const srcHeight = video.videoHeight;
                        const targetAspect = 9 / 16;

                        // Calculate the crop region from the source video
                        let cropWidth, cropHeight, cropX, cropY;

                        if (srcWidth / srcHeight > targetAspect) {
                            // Video is wider than 9:16 - crop the sides
                            cropHeight = srcHeight;
                            cropWidth = Math.round(srcHeight * targetAspect);
                            cropX = Math.round((srcWidth - cropWidth) / 2);
                            cropY = 0;
                        } else {
                            // Video is taller than 9:16 - crop top/bottom
                            cropWidth = srcWidth;
                            cropHeight = Math.round(srcWidth / targetAspect);
                            cropX = 0;
                            cropY = Math.round((srcHeight - cropHeight) / 2);
                        }

                        // Store crop parameters for drawing
                        this.cropParams = { cropX, cropY, cropWidth, cropHeight };

                        // Output dimensions (scaled portrait)
                        targetWidth = Math.round(cropWidth * settings.scale);
                        targetHeight = Math.round(cropHeight * settings.scale);

                        console.log(`Crop region: (${cropX}, ${cropY}) ${cropWidth}x${cropHeight} from ${srcWidth}x${srcHeight}`);
                    }

                    // Ensure even dimensions for codec compatibility
                    canvas.width = targetWidth % 2 === 0 ? targetWidth : targetWidth - 1;
                    canvas.height = targetHeight % 2 === 0 ? targetHeight : targetHeight - 1;

                    // Enforce minimum resolution
                    if (canvas.width < 320) {
                        const ratio = 320 / canvas.width;
                        canvas.width = 320;
                        canvas.height = Math.round(canvas.height * ratio);
                        canvas.height = canvas.height % 2 === 0 ? canvas.height : canvas.height - 1;
                    }

                    console.log(`Compressing: ${video.videoWidth}x${video.videoHeight} -> ${canvas.width}x${canvas.height}${this.cropToPortrait ? ' (cropping to 9:16 portrait)' : ''}`);
                    if (this.cropToPortrait) {
                        console.log(`Cropping enabled: output ${canvas.width}x${canvas.height} (portrait 9:16)`);
                    }
                    console.log(`Bitrate: ${(settings.bitrate / 1000000).toFixed(2)} Mbps, FPS: ${settings.fps}`);

                    const stream = canvas.captureStream(settings.fps);

                    // Extract and add audio track
                    let hasAudio = false;
                    if (video.mozCaptureStream || video.captureStream) {
                        try {
                            const videoStream = video.mozCaptureStream ? video.mozCaptureStream() : video.captureStream();
                            const audioTracks = videoStream.getAudioTracks();

                            if (audioTracks.length > 0) {
                                audioTracks.forEach(track => {
                                    stream.addTrack(track);
                                    hasAudio = true;
                                });
                                console.log('Audio track added successfully');
                            }
                        } catch (e) {
                            console.warn('Audio extraction failed:', e);
                        }
                    }

                    const recorderOptions = {
                        mimeType: codecInfo.mimeType,
                        videoBitsPerSecond: settings.bitrate
                    };

                    if (hasAudio) {
                        recorderOptions.audioBitsPerSecond = 64000;
                    }

                    const mediaRecorder = new MediaRecorder(stream, recorderOptions);

                    this.currentMimeType = mediaRecorder.mimeType ?
                        mediaRecorder.mimeType.split(';')[0] :
                        codecInfo.mimeType.split(';')[0];

                    const chunks = [];
                    let lastProgressUpdate = 0;
                    let frameCount = 0;
                    let rafId = null;
                    let totalBytesRecorded = 0;
                    let lastBitrateCheck = 0;
                    let bitrateWarningIssued = false;

                    mediaRecorder.ondataavailable = (e) => {
                        if (e.data && e.data.size > 0) {
                            chunks.push(e.data);
                            totalBytesRecorded += e.data.size;

                            // Adaptive bitrate monitoring (check every 5 seconds of video)
                            const now = Date.now();
                            if (now - lastBitrateCheck > 5000 && video.currentTime > 5) {
                                lastBitrateCheck = now;
                                const currentSizeMB = totalBytesRecorded / (1024 * 1024);
                                const progress = video.currentTime / metadata.duration;
                                const projectedSizeMB = currentSizeMB / progress;

                                if (projectedSizeMB > maxSizeMB * 1.15 && !bitrateWarningIssued) {
                                    console.warn(`Projected size ${projectedSizeMB.toFixed(1)}MB exceeds target. May need retry.`);
                                    bitrateWarningIssued = true;
                                }
                            }
                        }
                    };

                    mediaRecorder.onstop = () => {
                        console.log(`Encoding complete: ${chunks.length} chunks, ${frameCount} frames`);

                        const blob = new Blob(chunks, {
                            type: this.currentMimeType.includes('mp4') ? 'video/mp4' : this.currentMimeType
                        });

                        const sizeMB = blob.size / (1024 * 1024);
                        const originalSizeMB = file.size / (1024 * 1024);
                        const reduction = ((originalSizeMB - sizeMB) / originalSizeMB * 100).toFixed(1);

                        console.log(`Result: ${originalSizeMB.toFixed(1)}MB -> ${sizeMB.toFixed(1)}MB (${reduction}% reduction)`);

                        video.pause();
                        URL.revokeObjectURL(videoUrl);

                        // Clean up canvas
                        canvas.width = 0;
                        canvas.height = 0;

                        resolve(blob);
                    };

                    mediaRecorder.onerror = (e) => {
                        console.error('MediaRecorder error:', e);
                        URL.revokeObjectURL(videoUrl);
                        reject(new Error('MediaRecorder error: ' + (e.error || 'Unknown error')));
                    };

                    // Use larger chunks for efficiency (1 second)
                    mediaRecorder.start(1000);
                    console.log('MediaRecorder started');

                    video.currentTime = 0;

                    const targetDuration = metadata.duration;
                    let lastDrawTime = 0;
                    const frameInterval = 1000 / settings.fps;

                    // Helper to draw frame with optional cropping
                    const drawVideoFrame = () => {
                        if (this.cropToPortrait && this.cropParams) {
                            // Draw cropped region to fill canvas (center crop to 9:16)
                            const { cropX, cropY, cropWidth, cropHeight } = this.cropParams;
                            ctx.drawImage(
                                video,
                                cropX, cropY, cropWidth, cropHeight,  // Source crop region
                                0, 0, canvas.width, canvas.height     // Destination (full canvas)
                            );
                        } else {
                            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                        }
                    };

                    const drawFrame = (timestamp) => {
                        if (!video.paused && !video.ended && mediaRecorder.state === 'recording') {
                            // Draw frame at correct interval
                            if (timestamp - lastDrawTime >= frameInterval) {
                                try {
                                    drawVideoFrame();
                                    frameCount++;
                                    lastDrawTime = timestamp;
                                } catch (e) {
                                    console.warn('Frame draw error:', e);
                                }
                            }

                            // Progress update
                            const now = Date.now();
                            if (now - lastProgressUpdate > 500) {
                                const videoTime = video.currentTime;
                                const progress = Math.min(95, 20 + (videoTime / targetDuration) * 75);
                                const currentSizeMB = totalBytesRecorded / (1024 * 1024);

                                onProgress({
                                    stage: 'compressing',
                                    progress: Math.round(progress),
                                    quality: settings.quality,
                                    currentTime: videoTime.toFixed(1),
                                    duration: targetDuration.toFixed(1),
                                    currentSize: currentSizeMB.toFixed(1)
                                });
                                lastProgressUpdate = now;
                            }

                            rafId = requestAnimationFrame(drawFrame);
                        }
                    };

                    video.addEventListener('ended', () => {
                        console.log('Video playback ended');
                        if (rafId) {
                            cancelAnimationFrame(rafId);
                        }
                        // Small delay to ensure all frames are recorded
                        setTimeout(() => {
                            if (mediaRecorder.state === 'recording') {
                                mediaRecorder.stop();
                            }
                        }, 300);
                    });

                    video.muted = true;
                    video.volume = 0;
                    video.playbackRate = 1.0;

                    // Start playback
                    setTimeout(async () => {
                        try {
                            await video.play();
                            console.log('Video playback started');
                            rafId = requestAnimationFrame(drawFrame);
                        } catch (err) {
                            console.error('Failed to start video playback:', err);
                            reject(err);
                        }
                    }, 100);

                } catch (error) {
                    console.error('Compression setup error:', error);
                    URL.revokeObjectURL(videoUrl);
                    reject(error);
                }
            };

            video.onerror = (e) => {
                console.error('Video loading error:', e);
                URL.revokeObjectURL(videoUrl);
                reject(new Error('Video loading error: ' + (e.message || 'Unknown error')));
            };

            video.src = videoUrl;
            video.load();
        });
    },

    // Intelligent retry with learned parameters
    async intelligentRetry(file, currentSizeMB, maxSizeMB, metadata, codecInfo, previousSettings, onProgress) {
        const overageRatio = currentSizeMB / maxSizeMB;
        console.log(`Retry needed: ${currentSizeMB.toFixed(1)}MB (${((overageRatio - 1) * 100).toFixed(1)}% over target)`);

        // Calculate required reduction
        const requiredReduction = maxSizeMB / currentSizeMB;

        // Determine retry strategy based on how far over we are
        let retryStrategy;
        if (overageRatio <= 1.15) {
            // Close to target - just reduce bitrate
            retryStrategy = 'bitrate-only';
        } else if (overageRatio <= 1.4) {
            // Moderate overage - reduce bitrate and slightly lower quality
            retryStrategy = 'bitrate-and-quality';
        } else {
            // Significant overage - need aggressive reduction
            retryStrategy = 'aggressive';
        }

        console.log(`Retry strategy: ${retryStrategy}`);

        // Determine quality levels for retry
        const qualityLevels = ['high', 'medium', 'low', 'ultra-low'];
        const currentQualityIndex = qualityLevels.indexOf(previousSettings.quality);

        let attempts = 0;
        const maxAttempts = 3;

        while (attempts < maxAttempts) {
            attempts++;

            let newSettings = { ...previousSettings };

            if (retryStrategy === 'bitrate-only' || attempts === 1) {
                // First attempt: reduce bitrate by the overage amount + safety margin
                newSettings.bitrate = Math.round(previousSettings.bitrate * requiredReduction * 0.88);
            } else if (retryStrategy === 'bitrate-and-quality' || attempts === 2) {
                // Second attempt: also drop quality level
                const nextQualityIndex = Math.min(currentQualityIndex + 1, qualityLevels.length - 1);
                window.userSelectedQuality = qualityLevels[nextQualityIndex];
                newSettings = this.calculateCompressionSettings(
                    file.size / (1024 * 1024),
                    maxSizeMB,
                    metadata,
                    codecInfo
                );
                // Apply additional bitrate reduction based on overage
                newSettings.bitrate = Math.round(newSettings.bitrate * requiredReduction * 0.85);
            } else {
                // Third attempt: ultra-low quality with aggressive bitrate
                window.userSelectedQuality = 'ultra-low';
                newSettings = this.calculateCompressionSettings(
                    file.size / (1024 * 1024),
                    maxSizeMB,
                    metadata,
                    codecInfo
                );
                newSettings.bitrate = Math.round(newSettings.bitrate * 0.7);
                newSettings.scale = Math.max(0.2, newSettings.scale * 0.85);
            }

            onProgress({
                stage: 'retrying',
                message: `Attempt ${attempts}: Adjusting compression (target reduction: ${((1 - requiredReduction) * 100).toFixed(0)}%)`,
                quality: newSettings.quality
            });

            console.log(`Retry attempt ${attempts}: bitrate=${(newSettings.bitrate / 1000000).toFixed(2)} Mbps, scale=${(newSettings.scale * 100).toFixed(0)}%`);

            const retryBlob = await this.performAdaptiveCompression(
                file,
                newSettings,
                metadata,
                codecInfo,
                maxSizeMB,
                onProgress
            );

            const retrySizeMB = retryBlob.size / (1024 * 1024);
            console.log(`Retry attempt ${attempts} result: ${retrySizeMB.toFixed(1)}MB`);

            if (retrySizeMB <= maxSizeMB) {
                const mimeType = this.currentMimeType || codecInfo.mimeType.split(';')[0];
                const extension = mimeType.includes('mp4') ? '.mp4' : '.webm';

                const compressedFile = new File(
                    [retryBlob],
                    file.name.replace(/\.[^/.]+$/, extension),
                    { type: mimeType }
                );

                onProgress({
                    stage: 'complete',
                    progress: 100,
                    originalSize: file.size,
                    compressedSize: compressedFile.size,
                    compressionRatio: compressedFile.size / file.size,
                    quality: newSettings.quality,
                    outputFormat: mimeType
                });

                return compressedFile;
            }

            // Update for next iteration
            currentSizeMB = retrySizeMB;
        }

        return null; // All retries failed
    },

    // Legacy method for compatibility
    getSupportedMimeType() {
        const codecInfo = this.selectOptimalCodec();
        console.log('Using mime type:', codecInfo.mimeType);
        return codecInfo.mimeType;
    },

    async getVideoMetadata(file) {
        return new Promise((resolve, reject) => {
            const video = document.createElement('video');
            video.preload = 'metadata';
            video.muted = true;

            const timeout = setTimeout(() => {
                URL.revokeObjectURL(video.src);
                reject(new Error('Video metadata loading timeout'));
            }, 30000);

            video.onloadedmetadata = async () => {
                clearTimeout(timeout);

                // WebM files from MediaRecorder often have Infinity duration
                // We need to seek to get the actual duration
                if (!video.duration || video.duration === Infinity) {
                    try {
                        // Seek to a large time to force browser to calculate duration
                        video.currentTime = Number.MAX_SAFE_INTEGER;
                        await new Promise((res) => {
                            video.ontimeupdate = () => {
                                video.ontimeupdate = null;
                                res();
                            };
                            // Fallback timeout
                            setTimeout(res, 2000);
                        });
                        video.currentTime = 0;
                    } catch (e) {
                        console.warn('Could not seek to get duration:', e);
                    }
                }

                // If still no valid duration, estimate from file size (rough estimate)
                let duration = video.duration;
                if (!duration || duration === Infinity || isNaN(duration)) {
                    // Estimate: assume ~1MB per 10 seconds for typical WebM
                    duration = Math.max(1, file.size / (1024 * 1024) * 10);
                    console.warn(`Could not get video duration, estimating: ${duration.toFixed(1)}s`);
                }

                URL.revokeObjectURL(video.src);

                resolve({
                    duration: duration,
                    width: video.videoWidth || 1920,
                    height: video.videoHeight || 1080,
                    aspectRatio: (video.videoWidth || 1920) / (video.videoHeight || 1080)
                });
            };

            video.onerror = () => {
                clearTimeout(timeout);
                URL.revokeObjectURL(video.src);
                reject(new Error('Failed to load video metadata'));
            };

            video.src = URL.createObjectURL(file);
        });
    }
};
