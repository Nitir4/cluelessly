import { html, css, LitElement } from '../../assets/lit-core-2.7.4.min.js';
import { unifiedPageStyles } from './sharedPageStyles.js';

export class AICustomizeView extends LitElement {
    static styles = [
        unifiedPageStyles,
        css`
            .unified-page {
                height: 100%;
            }
            .unified-wrap {
                height: 100%;
                display: flex;
                flex-direction: column;
                gap: 16px;
            }
            section.surface {
                flex: 1;
                display: flex;
                flex-direction: column;
                padding: 16px;
                gap: 14px;
            }
            .header-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
            }
            .page-subtitle {
                font-size: 13px;
                color: var(--text-secondary, #94a3b8);
                margin-top: 2px;
            }
            .template-bar {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                align-items: center;
            }
            .template-label {
                font-size: 12px;
                font-weight: 600;
                color: var(--text-secondary, #94a3b8);
                margin-right: 4px;
            }
            .preset-chip {
                background: rgba(255, 255, 255, 0.06);
                border: 1px solid rgba(255, 255, 255, 0.12);
                color: var(--text-main, #f8fafc);
                padding: 4px 10px;
                border-radius: 12px;
                font-size: 11px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s ease;
            }
            .preset-chip:hover {
                background: rgba(99, 102, 241, 0.25);
                border-color: rgba(99, 102, 241, 0.5);
                color: #ffffff;
            }
            .editor-container {
                flex: 1;
                display: flex;
                flex-direction: column;
                gap: 8px;
                min-height: 0;
            }
            textarea.control {
                flex: 1;
                resize: none;
                overflow-y: auto;
                min-height: 200px;
                font-family: var(--font-sans, inherit);
                font-size: 13px;
                line-height: 1.5;
                padding: 12px;
                border-radius: 8px;
                background: rgba(0, 0, 0, 0.25);
                border: 1px solid rgba(255, 255, 255, 0.12);
                color: var(--text-main, #f8fafc);
            }
            textarea.control:focus {
                outline: none;
                border-color: #6366f1;
                box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2);
            }
            .footer-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 12px;
                color: var(--text-secondary, #94a3b8);
            }
            .status-badge {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                color: #34d399;
                font-size: 12px;
                font-weight: 500;
            }
            .clear-btn {
                background: transparent;
                border: none;
                color: #ef4444;
                font-size: 12px;
                cursor: pointer;
                padding: 2px 6px;
            }
            .clear-btn:hover {
                text-decoration: underline;
            }
        `,
    ];

    static properties = {
        selectedProfile: { type: String },
        onProfileChange: { type: Function },
        _context: { state: true },
        _savedState: { state: true },
    };

    constructor() {
        super();
        this.selectedProfile = 'interview';
        this.onProfileChange = () => {};
        this._context = '';
        this._savedState = true;
        this._loadFromStorage();
    }

    async _loadFromStorage() {
        try {
            const prefs = await fInternship.storage.getPreferences();
            this._context = prefs.customPrompt || '';
            this.requestUpdate();
        } catch (error) {
            console.error('Error loading AI customize storage:', error);
        }
    }

    async _saveContext(val) {
        this._context = val;
        this._savedState = false;
        await fInternship.storage.updatePreference('customPrompt', val);
        this._savedState = true;
        this.requestUpdate();
    }

    _applyTemplate(type) {
        const templates = {
            interview: `[MY RESUME & BACKGROUND]
Role: Senior Software Engineer
Experience: 5 years in Full Stack Web Development (React, Node.js, Python, PostgreSQL)
Key Achievements: Led migration to microservices, reduced API latency by 40%.

[TARGET JOB DESCRIPTION]
Role: Lead Engineer at TechCorp
Requirements: System architecture, React performance optimization, team leadership.

[CONSTRAINTS & PREFERENCES]
- Emphasize practical leadership examples
- Highlight React hooks and state management expertise`,

            sales: `[PRODUCT INFORMATION]
Product: Enterprise Cloud Analytics Platform
Key Benefits: 35% cost reduction, zero downtime setup, SOC2 compliant.

[PROSPECT PROFILE]
Target Role: VP of IT / CTO
Main Pain Points: Legacy infrastructure costs, compliance risks.

[TALKING POINTS & OBJECTIONS]
- Competitor differentiator: 24/7 dedicated support
- Budget objection: Offer flexible quarterly payment schedule`,

            meeting: `[MEETING CONTEXT]
Project: Q3 Platform Redesign Check-in
Team Members: Product Manager, UX Lead, Lead Architect.

[KEY OBJECTIVES]
- Present completed UI components
- Secure approval on launch timeline (Sept 15)
- Discuss backend API integration dependencies`,

            exam: `[EXAM SUBJECT & TOPICS]
Subject: Computer Science - Algorithms & Data Structures
Focus: Dynamic Programming, Graph Traversals (DFS/BFS), Sorting Complexity.

[FORMAT INSTRUCTIONS]
- Provide answer option letter first (e.g. B)
- Give concise 1-sentence proof for correctness`
        };

        if (templates[type]) {
            this._saveContext(templates[type]);
        }
    }

    _clearContext() {
        this._saveContext('');
    }

    render() {
        return html`
            <div class="unified-page">
                <div class="unified-wrap">
                    <div class="header-bar">
                        <div>
                            <div class="page-title">AI Context & Custom Instructions</div>
                            <div class="page-subtitle">This information is injected directly into the AI system prompt at session start.</div>
                        </div>
                        <div class="status-badge">
                            ${this._savedState ? '✓ Active for AI sessions' : 'Saving...'}
                        </div>
                    </div>

                    <section class="surface">
                        <div class="template-bar">
                            <span class="template-label">Quick Templates:</span>
                            <button class="preset-chip" @click=${() => this._applyTemplate('interview')}>💼 Job Interview</button>
                            <button class="preset-chip" @click=${() => this._applyTemplate('sales')}>📈 Sales Pitch</button>
                            <button class="preset-chip" @click=${() => this._applyTemplate('meeting')}>🤝 Meeting</button>
                            <button class="preset-chip" @click=${() => this._applyTemplate('exam')}>📚 Exam / Test</button>
                        </div>

                        <div class="editor-container">
                            <textarea
                                class="control"
                                placeholder="Paste your resume details, job description, product facts, or custom rules here. AI will use this context immediately when your session starts..."
                                .value=${this._context}
                                @input=${e => this._saveContext(e.target.value)}
                            ></textarea>
                            <div class="footer-row">
                                <span>${this._context.length} characters</span>
                                ${this._context.length > 0 ? html`
                                    <button class="clear-btn" @click=${() => this._clearContext()}>Clear Context</button>
                                ` : ''}
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        `;
    }
}

customElements.define('ai-customize-view', AICustomizeView);
