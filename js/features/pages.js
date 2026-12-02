/**
 * Static content pages: About, Contact, Terms, Privacy, FAQ and DMCA.
 *
 * Each renderer replaces #mainContent with translated markup; the router
 * calls them by name.
 */
import { setCurrentView } from '../core/state.js';
import { t } from '../i18n/index.js';

export function loadAboutPage() {
    setCurrentView('about');
    const mainContent = document.getElementById('mainContent');
    mainContent.innerHTML = `
        <div class="static-page">
            <h1>${t('about.title')}</h1>

            <section class="static-section">
                <h2>${t('about.whatIs')}</h2>
                <p>${t('about.whatIsDesc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('about.whyNostr')}</h2>
                <p>${t('about.whyNostrDesc')}</p>
                <ul>
                    <li><strong>${t('about.benefit1')}</strong> ${t('about.benefit1Desc')}</li>
                    <li><strong>${t('about.benefit2')}</strong> ${t('about.benefit2Desc')}</li>
                    <li><strong>${t('about.benefit3')}</strong> ${t('about.benefit3Desc')}</li>
                    <li><strong>${t('about.benefit4')}</strong> ${t('about.benefit4Desc')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('about.howItWorks')}</h2>
                <p>${t('about.howItWorksDesc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('about.features')}</h2>
                <ul>
                    <li>${t('about.feature1')}</li>
                    <li>${t('about.feature2')}</li>
                    <li>${t('about.feature3')}</li>
                    <li>${t('about.feature4')}</li>
                    <li>${t('about.feature5')}</li>
                    <li>${t('about.feature6')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('about.openSource')}</h2>
                <p>${t('about.openSourceDesc')}</p>
                <p><a href="https://github.com/Spl0itable/plebs-app" target="_blank" rel="noopener" class="accent-link">${t('about.githubRepo')}</a></p>
            </section>

            <section class="static-section">
                <h2>${t('about.builtBy')}</h2>
                <p>${t('about.builtByDesc')}</p>
            </section>
        </div>
    `;
}

export function loadContactPage() {
    setCurrentView('contact');
    const mainContent = document.getElementById('mainContent');
    mainContent.innerHTML = `
        <div class="static-page">
            <h1>${t('contact.title')}</h1>

            <section class="static-section">
                <h2>${t('contact.getInTouch')}</h2>
                <p>${t('contact.getInTouchDesc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('contact.github')}</h2>
                <p>${t('contact.githubDesc')}</p>
                <p><a href="https://github.com/Spl0itable/plebs-app/issues" target="_blank" rel="noopener" class="accent-link">${t('contact.githubIssues')}</a></p>
            </section>

            <section class="static-section">
                <h2>${t('contact.company')}</h2>
                <p>${t('contact.companyDesc')}</p>
                <p><a href="https://nostrservices.com" target="_blank" rel="noopener" class="accent-link">nostrservices.com</a></p>
            </section>
        </div>
    `;
}

export function loadTermsPage() {
    setCurrentView('terms');
    const mainContent = document.getElementById('mainContent');
    mainContent.innerHTML = `
        <div class="static-page">
            <h1>${t('terms.title')}</h1>
            <p class="last-updated">${t('terms.lastUpdated')}</p>

            <section class="static-section">
                <h2>${t('terms.section1Title')}</h2>
                <p>${t('terms.section1Desc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('terms.section2Title')}</h2>
                <p>${t('terms.section2Desc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('terms.section3Title')}</h2>
                <p>${t('terms.section3Desc')}</p>
                <ul>
                    <li>${t('terms.section3Item1')}</li>
                    <li>${t('terms.section3Item2')}</li>
                    <li>${t('terms.section3Item3')}</li>
                    <li>${t('terms.section3Item4')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('terms.section4Title')}</h2>
                <p>${t('terms.section4Desc')}</p>
                <ul>
                    <li>${t('terms.section4Item1')}</li>
                    <li>${t('terms.section4Item2')}</li>
                    <li>${t('terms.section4Item3')}</li>
                    <li>${t('terms.section4Item4')}</li>
                </ul>
                <p>${t('terms.section4Note')}</p>
            </section>

            <section class="static-section">
                <h2>${t('terms.section5Title')}</h2>
                <p>${t('terms.section5Desc')}</p>
                <ul>
                    <li>${t('terms.section5Item1')}</li>
                    <li>${t('terms.section5Item2')}</li>
                    <li>${t('terms.section5Item3')}</li>
                    <li>${t('terms.section5Item4')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('terms.section6Title')}</h2>
                <p>${t('terms.section6Desc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('terms.section7Title')}</h2>
                <p>${t('terms.section7Desc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('terms.section8Title')}</h2>
                <p>${t('terms.section8Desc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('terms.section9Title')}</h2>
                <p>${t('terms.section9Desc')}</p>
            </section>
        </div>
    `;
}

export function loadPrivacyPage() {
    setCurrentView('privacy');
    const mainContent = document.getElementById('mainContent');
    mainContent.innerHTML = `
        <div class="static-page">
            <h1>${t('privacy.title')}</h1>
            <p class="last-updated">${t('privacy.lastUpdated')}</p>

            <section class="static-section">
                <h2>${t('privacy.section1Title')}</h2>
                <p>${t('privacy.section1Desc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('privacy.section2Title')}</h2>
                <p>${t('privacy.section2Desc')}</p>
                <ul>
                    <li>${t('privacy.section2Item1')}</li>
                    <li>${t('privacy.section2Item2')}</li>
                    <li>${t('privacy.section2Item3')}</li>
                    <li>${t('privacy.section2Item4')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('privacy.section3Title')}</h2>
                <p><strong>${t('privacy.section3LocalTitle')}</strong></p>
                <ul>
                    <li>${t('privacy.section3LocalItem1')}</li>
                    <li>${t('privacy.section3LocalItem2')}</li>
                    <li>${t('privacy.section3LocalItem3')}</li>
                    <li>${t('privacy.section3LocalItem4')}</li>
                </ul>
                <p><strong>${t('privacy.section3CollectTitle')}</strong></p>
                <ul>
                    <li>${t('privacy.section3CollectItem1')}</li>
                    <li>${t('privacy.section3CollectItem2')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('privacy.section4Title')}</h2>
                <p>${t('privacy.section4Desc')}</p>
                <ul>
                    <li>${t('privacy.section4Item1')}</li>
                    <li>${t('privacy.section4Item2')}</li>
                    <li>${t('privacy.section4Item3')}</li>
                    <li>${t('privacy.section4Item4')}</li>
                    <li>${t('privacy.section4Item5')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('privacy.section5Title')}</h2>
                <p>${t('privacy.section5Desc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('privacy.section6Title')}</h2>
                <p>${t('privacy.section6Desc')}</p>
                <ul>
                    <li>${t('privacy.section6Item1')}</li>
                    <li>${t('privacy.section6Item2')}</li>
                    <li>${t('privacy.section6Item3')}</li>
                </ul>
                <p>${t('privacy.section6Note')}</p>
            </section>

            <section class="static-section">
                <h2>${t('privacy.section7Title')}</h2>
                <p>${t('privacy.section7Desc')}</p>
                <ul>
                    <li>${t('privacy.section7Item1')}</li>
                    <li>${t('privacy.section7Item2')}</li>
                    <li>${t('privacy.section7Item3')}</li>
                    <li>${t('privacy.section7Item4')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('privacy.section8Title')}</h2>
                <p>${t('privacy.section8Desc')}</p>
                <ul>
                    <li>${t('privacy.section8Item1')}</li>
                    <li>${t('privacy.section8Item2')}</li>
                    <li>${t('privacy.section8Item3')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('privacy.section9Title')}</h2>
                <p>${t('privacy.section9Desc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('privacy.section10Title')}</h2>
                <p>${t('privacy.section10Desc')}</p>
            </section>
        </div>
    `;
}

export function loadFaqPage() {
    setCurrentView('faq');
    const mainContent = document.getElementById('mainContent');
    mainContent.innerHTML = `
        <div class="static-page">
            <h1>${t('faq.title')}</h1>

            <div class="faq-category">
                <h2>${t('faq.aboutPlebs')}</h2>
                <div class="faq-accordion">
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q1')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a1')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q2')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a2')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q3')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a3')}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="faq-category">
                <h2>${t('faq.nostrProtocol')}</h2>
                <div class="faq-accordion">
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q4')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a4')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q5')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a5Title')}
                                <ul>
                                    <li><strong>${t('faq.a5Item1')}</strong> ${t('faq.a5Item1Desc')}</li>
                                    <li><strong>${t('faq.a5Item2')}</strong> ${t('faq.a5Item2Desc')}</li>
                                    <li><strong>${t('faq.a5Item3')}</strong> ${t('faq.a5Item3Desc')}</li>
                                    <li><strong>${t('faq.a5Item4')}</strong> ${t('faq.a5Item4Desc')}</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q6')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a6')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q7')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a7')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q8')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a8')}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="faq-category">
                <h2>${t('faq.videoStorage')}</h2>
                <div class="faq-accordion">
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q9')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a9')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q10')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a10')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q11')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a11')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q12')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a12')}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="faq-category">
                <h2>${t('faq.featuresUsage')}</h2>
                <div class="faq-accordion">
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q13')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a13Title')}
                                <ul>
                                    <li><strong>${t('faq.a13Item1')}</strong> ${t('faq.a13Item1Desc')}</li>
                                    <li><strong>${t('faq.a13Item2')}</strong> ${t('faq.a13Item2Desc')}</li>
                                    <li><strong>${t('faq.a13Item3')}</strong> ${t('faq.a13Item3Desc')}</li>
                                </ul>
                                ${t('faq.a13Note')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q14')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a14')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q15')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a15Title')}
                                <ul>
                                    <li>${t('faq.a15Item1')}</li>
                                    <li>${t('faq.a15Item2')}</li>
                                    <li>${t('faq.a15Item3')}</li>
                                    <li>${t('faq.a15Item4')}</li>
                                    <li>${t('faq.a15Item5')}</li>
                                </ul>
                                ${t('faq.a15Note')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            What is NSFW content and how do I access it?
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                NSFW (Not Safe For Work) content is adult material that is hidden by default. To view NSFW content, go to Settings and enable the NSFW toggle. When uploading adult content, always tag it as NSFW so others can filter appropriately.
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            How does the recommendation system work?
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                Plebs shows recommendations based on what's popular, recent content, and content from creators you follow. There's no algorithmic manipulation trying to maximize your engagement or show you controversial content. What you see is based on transparent metrics like views, likes, and zaps.
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            Can I watch live streams?
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                Yes! Plebs supports live streaming via Nostr. You can watch live streams from the Live section in the sidebar. Live streams include real-time chat and zapping capabilities. To go live yourself, you'll need streaming software that supports Nostr.
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="faq-category">
                <h2>${t('faq.selfModeration')}</h2>
                <div class="faq-accordion">
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q16')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a16')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q17')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a17Intro')}
                                <ul>
                                    <li><strong>${t('faq.a17Pack1')}</strong> ${t('faq.a17Pack1Desc')}</li>
                                    <li><strong>${t('faq.a17Pack2')}</strong> ${t('faq.a17Pack2Desc')}</li>
                                    <li><strong>${t('faq.a17Pack3')}</strong> ${t('faq.a17Pack3Desc')}</li>
                                    <li><strong>${t('faq.a17Pack4')}</strong> ${t('faq.a17Pack4Desc')}</li>
                                    <li><strong>${t('faq.a17Pack5')}</strong> ${t('faq.a17Pack5Desc')}</li>
                                    <li><strong>${t('faq.a17Pack6')}</strong> ${t('faq.a17Pack6Desc')}</li>
                                    <li><strong>${t('faq.a17Pack7')}</strong> ${t('faq.a17Pack7Desc')}</li>
                                    <li><strong>${t('faq.a17Pack8')}</strong> ${t('faq.a17Pack8Desc')}</li>
                                </ul>
                                ${t('faq.a17Note')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q18')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a18')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q19')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a19')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q20')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a20')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q21')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a21')}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="faq-category">
                <h2>${t('faq.privacySecurity')}</h2>
                <div class="faq-accordion">
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q22')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a22')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q23')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a23')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q24')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a24')}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="faq-category">
                <h2>${t('faq.troubleshooting')}</h2>
                <div class="faq-accordion">
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q25')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a25Intro')}
                                <ul>
                                    <li>${t('faq.a25Item1')}</li>
                                    <li>${t('faq.a25Item2')}</li>
                                    <li>${t('faq.a25Item3')}</li>
                                    <li>${t('faq.a25Item4')}</li>
                                    <li>${t('faq.a25Item5')}</li>
                                </ul>
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q26')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a26')}
                            </div>
                        </div>
                    </div>
                    <div class="faq-item">
                        <button class="faq-question" onclick="toggleFaqItem(this)">
                            ${t('faq.q27')}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div class="faq-answer">
                            <div class="faq-answer-content">
                                ${t('faq.a27')}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
}

export function toggleFaqItem(button) {
    const faqItem = button.parentElement;
    const wasActive = faqItem.classList.contains('active');

    // Close all other FAQ items in the same accordion
    const accordion = faqItem.closest('.faq-accordion');
    accordion.querySelectorAll('.faq-item').forEach(item => {
        item.classList.remove('active');
    });

    // Toggle the clicked item
    if (!wasActive) {
        faqItem.classList.add('active');
    }
}

export function loadDmcaPage() {
    setCurrentView('dmca');
    const mainContent = document.getElementById('mainContent');
    mainContent.innerHTML = `
        <div class="static-page">
            <h1>${t('dmca.title')}</h1>
            <p class="last-updated">${t('dmca.lastUpdated')}</p>

            <section class="static-section">
                <h2>${t('dmca.architectureTitle')}</h2>
                <p>${t('dmca.architectureDesc')}</p>
                <ul>
                    <li><strong>${t('dmca.architectureItem1')}</strong> ${t('dmca.architectureItem1Desc')}</li>
                    <li>${t('dmca.architectureItem2')}</li>
                    <li>${t('dmca.architectureItem3')}</li>
                    <li>${t('dmca.architectureItem4')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('dmca.filingTitle')}</h2>
                <p>${t('dmca.filingDesc')}</p>

                <h3 style="margin-top: 1rem; margin-bottom: 0.5rem; color: var(--text-primary);">${t('dmca.forVideoTitle')}</h3>
                <p>${t('dmca.forVideoDesc')}</p>
                <ul>
                    <li>${t('dmca.forVideoItem1')}</li>
                    <li>${t('dmca.forVideoItem2')}</li>
                    <li>${t('dmca.forVideoItem3')}</li>
                </ul>

                <h3 style="margin-top: 1rem; margin-bottom: 0.5rem; color: var(--text-primary);">${t('dmca.forMetadataTitle')}</h3>
                <p>${t('dmca.forMetadataDesc')}</p>
                <ul>
                    <li>${t('dmca.forMetadataItem1')}</li>
                    <li>${t('dmca.forMetadataItem2')}</li>
                    <li>${t('dmca.forMetadataItem3')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('dmca.whatWeCanDoTitle')}</h2>
                <p>${t('dmca.whatWeCanDoDesc')}</p>
                <ul>
                    <li>${t('dmca.whatWeCanDoItem1')}</li>
                    <li>${t('dmca.whatWeCanDoItem2')}</li>
                    <li>${t('dmca.whatWeCanDoItem3')}</li>
                </ul>
                <p>${t('dmca.toRequestAssistance')}</p>
                <ul>
                    <li>${t('dmca.assistanceItem1')}</li>
                    <li>${t('dmca.assistanceItem2')}</li>
                    <li>${t('dmca.assistanceItem3')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('dmca.blossomOperatorsTitle')}</h2>
                <p>${t('dmca.blossomOperatorsDesc')}</p>
                <p><a href="https://github.com/hzrd149/blossom" target="_blank" rel="noopener" class="accent-link">${t('dmca.blossomOperatorsLink')}</a></p>
            </section>

            <section class="static-section">
                <h2>${t('dmca.considerationsTitle')}</h2>
                <ul>
                    <li><strong>${t('dmca.considerationsItem1')}</strong> ${t('dmca.considerationsItem1Desc')}</li>
                    <li><strong>${t('dmca.considerationsItem2')}</strong> ${t('dmca.considerationsItem2Desc')}</li>
                    <li><strong>${t('dmca.considerationsItem3')}</strong> ${t('dmca.considerationsItem3Desc')}</li>
                    <li><strong>${t('dmca.considerationsItem4')}</strong> ${t('dmca.considerationsItem4Desc')}</li>
                </ul>
            </section>

            <section class="static-section">
                <h2>${t('dmca.counterNotificationTitle')}</h2>
                <p>${t('dmca.counterNotificationDesc')}</p>
            </section>

            <section class="static-section">
                <h2>${t('dmca.contactTitle')}</h2>
                <p>${t('dmca.contactDesc')} <a href="#/contact" class="accent-link">${t('dmca.contactLink')}</a></p>
            </section>
        </div>
    `;
}

