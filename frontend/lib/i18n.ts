export type Language = 'en' | 'fr';

export const translations = {
    en: {
        inbox: {
            title: "Inbox",
            unread: "unread",
            viewAll: "View all",
            empty: "No messages yet",
            emptyDesc: "Your conversation history will appear here.",
            selectPrompt: "Select a conversation",
            selectDesc: "Click a conversation to see its messages",
            searchPlaceholder: "Search…",
            filters: {
                all: "All",
                active: "Active",
                archived: "Archived",
            },
            status: {
                noConversations: "No conversations",
                noConversationsDesc: "You don't have any messages yet. Tenant enquiries will appear here.",
            },
            time: {
                yesterday: "Yesterday",
            },
            propertyFallback: "Property",
        },
        documents: {
            back: "Back to home",
            title: "Your",
            accent: "documents.",
            subtitle: "What happens to each paper you send us.",
            checks: {
                title: "Papers you send for a check",
                body: "Identity, income and property papers are read, checked, then deleted. We keep only the result.",
                cta: "See my check results",
            },
            guarantor: {
                title: "Guarantor papers",
                body: "Guarantor papers are read, checked, then deleted. We keep the guarantor's monthly income, encrypted, to tell landlords whether it is at least 3 times the rent.",
                cta: "Manage my guarantor",
            },
            dossier: {
                title: "Your rental file",
                body: "Files you add to your rental file are kept until you delete them.",
                cta: "Open my rental file",
            },
        },
        verification: {
            hub: {
                back: "Back to home",
                title: "Your",
                accent: "checks.",
                subtitle: "Do each one once. We read your papers, keep the result and delete the papers.",
                stepOf: "Step {{current}} of {{total}}",
                stepsLabel: "Your checks",
                loading: "Loading your checks",
                error: {
                    title: "We couldn't load your checks.",
                    body: "Check your connection, then try again.",
                    retry: "Try again",
                },
                steps: {
                    identity: "Identity",
                    income: "Income",
                    guarantor: "Guarantor · optional",
                    property: "Property papers",
                },
                list: {
                    title: "Where you are",
                    start: "Start",
                    view: "View",
                    identityTodo: "Identity: not checked yet",
                    incomeTodo: "Income: not added yet",
                    incomeOptional: "Income: optional, you have a guarantee",
                    guarantorTodo: "Guarantor: optional",
                    propertyTodo: "Property papers: not checked yet",
                },
                lockedCta: "Check my identity first",
                identity: {
                    title: "Your",
                    accent: "identity.",
                    intro: "Choose a photo ID, then take a live selfie. We compare the two, keep the result and delete the photos.",
                    done: "Identity checked",
                    detail: "Photo ID read, with a live selfie",
                    kept: "We kept the result and deleted the photos.",
                },
                income: {
                    title: "Your",
                    accent: "income.",
                    intro: "Pick where your papers come from. We read them, keep the result and delete them.",
                    locked: "Check your identity first: your income is matched to the person it belongs to.",
                    done: "Income checked",
                    kept: "We kept the result and deleted the papers. Never the amount.",
                    againBody: "Applying for a place with a higher rent? Do the check again with that rent, so its owner can see your result. The new result replaces this one.",
                    again: "Check my income again",
                    optionsLabel: "Where are your papers from?",
                    french: {
                        title: "Papers from France",
                        note: "Payslips, an employment contract, a tax notice or a scholarship notice.",
                    },
                    abroad: {
                        title: "Papers from abroad",
                        note: "Foreign income, savings, a scholarship or a sponsor.",
                    },
                },
                guarantor: {
                    title: "Your",
                    accent: "guarantor.",
                    intro: "Optional. If someone or a scheme guarantees your rent, add it here.",
                    locked: "Check your identity first: a guarantor is linked to your profile.",
                    add: "Add a guarantor",
                    manage: "Change my guarantor",
                    continue: "Finish adding the papers",
                    certificate: "Guarantee certificate checked",
                    certificateDetail: "Certificate read, then deleted",
                    studentIntro: "Start here. Visale is a free guarantee from Action Logement for your rent. With a certificate, adding your income is optional.",
                    useIncome: "I don't have one: add my income",
                    signBy: "Sign your lease by {{date}} at the latest",
                    limits: "The most your rent can be, charges included, according to your certificate:",
                    areas: {
                        ile_de_france: "Paris region: €{{amount}}",
                        large_city: "Urban areas of over 100,000 people: €{{amount}}",
                        elsewhere: "Rest of France: €{{amount}}",
                    },
                    expired: "Guarantee certificate out of date",
                    expiredDetail: "The deadline to sign a lease with it has passed. Add a new one.",
                    sent: "Guarantor papers sent",
                    sentDetail: "They were not read. Send them again to have them checked.",
                    started: "Guarantor papers started",
                    startedDetail: "Some papers are still missing.",
                    papers: "Guarantor's papers checked",
                    papersDetail: "Landlords see whether their income is at least 3 times the rent, never the amount.",
                    none: "No guarantor",
                    noneDetail: "You chose to apply without one.",
                },
                property: {
                    title: "Your",
                    accent: "property papers.",
                    intro: "Send the property tax notice for a listing. We check that your name matches it, then delete it.",
                    another: "To check another listing, send its papers below.",
                    done: "Property papers checked",
                    detail: "Your name matches the property tax notice",
                    limit: "This shows you control the property. It does not prove who legally owns it.",
                },
                visale: "No guarantor? Visale is a free guarantee from Action Logement. See visale.fr to find out whether you qualify.",
                sees: {
                    tenantTitle: "What a landlord will see",
                    landlordTitle: "What a tenant will see",
                    note: "Never the document, never the amount.",
                },
                share: {
                    title: "Share your checks",
                    body: "Make a signed link that shows your results, never your papers. It expires on its own.",
                    cta: "Make my link",
                    working: "Making your link…",
                    error: "We couldn't make your link. Finish your checks, then try again.",
                },
                keep: {
                    title: "What we keep",
                    identityIncome: "Identity and income papers are read, checked and deleted. We keep only the result.",
                    guarantor: "Guarantor papers are read, checked and deleted. We keep the guarantor's monthly income, encrypted, until you remove them.",
                    property: "Property papers are read, checked and deleted. We keep only the result.",
                },
                toast: {
                    done: "Done. Your result is saved.",
                },
            },
            buttons: {
                ownership: "Check property papers",
            },
            intl: {
                bands: {
                    amount_only: "Funds checked",
                    covers_12m_plus: "Funds checked: they cover 12 months of rent or more",
                    covers_6m: "Funds checked: they cover 6 to 11 months of rent",
                    covers_3m: "Funds checked: they cover 3 to 5 months of rent",
                    covers_under_3m: "Funds checked: they cover less than 3 months of rent",
                    loan_approved: "Student loan approved, not yet paid out",
                },
                docTypes: {
                    bank_statement: "Bank statement (yours or a sponsor's)",
                    scholarship_letter: "Scholarship award letter",
                    sponsorship_letter: "Sponsorship letter",
                    loan_approval: "Student loan approval",
                },
                loanHint: "Send only the page showing your name, the amount and the date. Landlords see that a loan was approved, never the amount.",
                docTypeLabel: "Document type",
                errors: {
                    fundsCurrency: "We couldn't verify these funds — the currency isn't supported. Try a document in euros.",
                    generic: "Verification failed. Please try again.",
                    incomeCurrency: "We couldn't verify this income — the currency isn't supported. Try a document in euros.",
                    noConsent: "Please consent to the automated document analysis to continue",
                    noFile: "Please select a document",
                },
                fileFormats: "PDF, JPG or PNG, up to 10 MB",
                fileSelect: "Choose a document",
                fundsSource: {
                    self: "My own",
                    sponsor: "A sponsor / parent",
                },
                fundsSourceLabel: "Whose funds are these?",
                incomeVerified: "Income checked (fiscal capacity)",
                paths: {
                    funds: "Savings / sponsorship",
                    income: "Foreign income",
                },
                rentHint: "The rent you are aiming for. Landlords see your result only for places at or below it.",
                rentLabel: "Monthly rent (€) — optional",
                rentPlaceholder: "e.g. 700",
                submit: "Check this document",
                submitting: "Verifying…",
                subtitle: "Use documents from outside France — foreign income, savings, scholarship, sponsorship or a student loan.",
                successNote: "Your document was read, then deleted. Only the result is kept.",
                title: "International solvency",
                toggle: {
                    french: "French documents",
                    international: "International documents",
                },
            },
            upload: {
                consent: "I consent to the automated analysis of my document by Google Gemini, used only to extract the facts needed for verification. The document is not kept afterwards.",
                consentLink: "Privacy policy",
                consentRequired: "Please consent to the automated document analysis to continue",
                situationTitle: "First, your situation",
                situationDesc: "It decides which papers we ask you for.",
                situationLabel: "Your situation",
                situationPlaceholder: "Choose your situation",
                situations: {
                    student: "Student",
                    young_professional: "Young professional",
                    self_employed: "Self-employed",
                    retired: "Retired",
                    other: "Other",
                },
                profileLabel: "Your profile:",
                profileStandard: "Standard",
                propertyCount: {
                    "1_4": "1 to 4 properties",
                    "5_100": "5 to 100 properties",
                    "100_plus": "More than 100 properties",
                },
                propertyLabel: "Which listing?",
                propertyLoading: "Loading your listings…",
                propertyPlaceholder: "Choose a listing",
                noProperties: "You have no listing yet. Add one, then check its papers.",
                addProperty: "Add a listing",
                docTypeLabel: "Which document?",
                docTypePlaceholder: "Choose a document",
                recommended: "recommended",
                fileLabel: "Your file",
                filePick: "Choose a file or drop it here",
                fileFormats: "PDF, JPG or PNG, up to 10 MB",
                submit: "Send for checking",
                uploading: "Sending…",
                refusals: {
                    unknown_type: "Pick a document type from the list.",
                    guarantee: "A guarantee certificate goes in the Guarantor step.",
                    unavailable: "We can't read documents right now. Try again in a few minutes.",
                    unreadable: "We couldn't read this document. Send a sharp copy of the whole page.",
                    wrong_document: "This document doesn't match the type you picked. Pick the right type, or send another document.",
                    bank_details: "Don't send bank details (RIB): a landlord can't ask for them before the lease is signed.",
                    name: "The name on this document doesn't match your account. Send a document in your name, or correct your name in your profile.",
                    expired_certificate: "This certificate's deadline has passed. Ask for a new one, then send it here.",
                    not_income: "This document doesn't show income. Send a payslip, a tax return or a bank statement.",
                    no_amount: "This document doesn't show an amount. Send one that does.",
                    old_payslip: "This payslip is more than three months old, or we couldn't read its month. Send a recent one.",
                    employer: "We couldn't find the employer's SIRET number in the national register. Send a sharper copy, or another document.",
                },
                stuck: "Still stuck? Write to us:",
                studentHint: "This shows landlords that you are a student. It doesn't count as income: add a scholarship, savings or a guarantor as well.",
                heic: "HEIC photo found. We send it as it is.",
                errors: {
                    properties: "We couldn't load your listings. Refresh the page and try again.",
                    situation: "We couldn't save your situation. Try again.",
                    missing: "Choose a document and add your file.",
                    upload: "The upload failed. Try again.",
                    validation: "This file was not accepted. Check it and try again.",
                    session: "We couldn't start the check. Try again.",
                    sessionExpired: "This QR code has expired. Make a new one.",
                },
                qr: {
                    making: "Making your code…",
                    intro: "Scan this code with your phone. You'll take the photos there.",
                    live: "Waiting for your phone",
                    stepsTitle: "How it works",
                    step1: "Open your phone's camera and scan the code.",
                    step2: "Choose your ID.",
                    step3: "Photograph it (both sides for a card), then take a live selfie.",
                    step4: "This page moves on by itself once you're done.",
                    expiresAt: "The code expires at {{time}}.",
                    copy: "Copy the link",
                    copied: "Link copied",
                    retry: "Try again",
                },
                mobile: {
                    intro: "Photograph your ID, then take a live selfie, on this phone.",
                    loading: "Loading…",
                    start: "Start",
                },
            },
        },
        esign: {
            title: "Electronic signature",
            subtitle: "Both parties, identities checked, sign the landlord-provided lease. Roomivo did not draft the wording and does not certify its legal compliance; it attests checked identities, document integrity, and timestamps.",
            loading: "Loading signing status…",
            list: {
                title: "My leases",
                loading: "Loading…",
                empty: "No leases yet",
                error: "Could not load your leases",
                start: "Start",
                month: "mo",
                statusSigned: "Signed",
                problem: "Report a problem in a home, or follow one",
                statusToSign: "To sign",
                statusDraft: "Draft",
            },
            step: {
                document: "Lease uploaded",
                landlord: "Landlord signed",
                tenant: "Tenant signed",
                evidence: "Proof issued",
            },
            upload: {
                cta: "Upload your lease (PDF)",
                hint: "Your own lease document. Roomivo does not modify it.",
                waiting: "Waiting for the landlord to upload the lease.",
            },
            sign: {
                ready: "Read the whole lease before you sign.",
                draw: "Draw your signature",
                clear: "Clear",
                orTyped: "Or type your full name",
                typedPlaceholder: "Full legal name",
                consent: "I consent to signing this lease electronically (eIDAS simple signature). I confirm my identity has been checked by Roomivo.",
                submit: "Sign the lease",
                waitingOther: "You have signed. Waiting for the other party to sign.",
            },
            document: {
                read: "Read the lease (PDF)",
                keep: "Download the lease you both signed (PDF)",
            },
            done: {
                title: "Lease signed by both parties",
                body: "A tamper-evident proof of signature is available. It records both checked signers, the document fingerprint (SHA-256), and timestamps, sealed with Roomivo’s Ed25519 signature.",
                download: "Download proof of signature",
            },
            legality: {
                validated: "Our automatic check found nothing to flag. It isn't legal advice and can miss things.",
                flaggedTitle: "Lease attached — not legality-verified",
                flaggedBody: "This is an automated screen, not legal advice. The following points were flagged; you may still proceed — signing records that they were shown and accepted.",
            },
            error: {
                load: "Could not load the signing status",
                notPdf: "The lease must be a PDF file",
                upload: "Upload failed",
                noSignature: "Draw or type your signature",
                noConsent: "You must consent to sign electronically",
                sign: "Signing failed",
                evidence: "Could not download the evidence pack",
                document: "Could not open the lease. Try again in a moment.",
                notRead: "Open and read the lease above first.",
            },
        },
        // Bios (WP3): required on both sides
        bio: {
            sectionTitle: "Public presentation",
            firstName: "First name (shown on your listings and applications)",
            firstNamePlaceholder: "Marc",
            label: "Short bio",
            placeholder: "Your situation (student, employed…), your rhythm of life, why this city. 40–300 characters.",
            guidance: "Required to publish a listing or apply. Do not include origin, religion, family status, health, or contact details.",
            saved: "Profile updated",
            saveFailed: "Could not save your profile. Bio must be 40–300 characters.",
            noContactDetails: "Your bio must not contain an email address or phone number.",
            landlordRequired: "Add a short bio to your profile before publishing — tenants need to know who they are dealing with.",
            tenantRequired: "Add a short bio to your profile before applying — landlords need to know who they are dealing with.",
            landlordCard: {
                title: "Who offers this home",
                identityVerified: "Checked identity",
                memberSince: "Member since",
                identityNotChecked: "Identity not checked yet.",
                payNothing: "Pay nothing before you have visited the home and signed the lease.",
            },
        },
        // Listing cards (shared landing + search)
        listing: {
            perMonth: "/ month",
            cc: "incl. charges",
            hc: "excl. charges",
            furnished: "Furnished",
            furnishedStated: "Furnished · owner's statement",
            unfurnished: "Unfurnished",
            bedroom: "bedroom",
            bedrooms: "bedrooms",
            availableNow: "Available now",
            availableFrom: "Available from",
            publishedBy: "Listed by",
            identityVerified: "checked identity",
            propertyPapersChecked: "Property papers checked",
            noPhotos: "Photos coming soon",
            colocationFrom: "From",
            roomsAvailable: "{{available}}/{{total}} rooms available",
            type: { apartment: "Apartment", house: "House", studio: "Studio", room: "Room" },
            diff: {
                privateBathroom: "Private bathroom",
                balcony: "Balcony",
                terrace: "Terrace",
                parking: "Parking",
                elevator: "Elevator",
            },
        },
        // Landing Page
        landing: {
            home: {
                hero: {
                    tenant: {
                        title1: "Land your real home.",
                        title2: "In a few clicks.",
                        sub: "See the place in photos and video taken on site, get your papers checked once, and sign from your phone."
                    },
                    landlord: {
                        title1: "Film it once.",
                        title2: "Your place speaks for itself.",
                        sub: "Add the basics, photograph each room and film one walk-through on your phone, and hear from students who have already seen the place.",
                        button: "List my place",
                        hint: "Listing is free. One small flat fee, once."
                    },
                    search: {
                        examples: {
                            one: "a studio in Lyon under €600",
                            two: "a flatshare in Nantes from September",
                            three: "2 bedrooms, 2 bathrooms in Paris"
                        },
                        understood: "Understood:",
                        lead: "I'm looking for",
                        try: "Try:",
                        button: "Show me rooms",
                        hint: "No account needed to look around."
                    }
                },
                nodes: {
                    tenant: {
                        film: "Photos and video taken on site",
                        papers: "Papers checked, then deleted",
                        lease: "The official French lease",
                        fee: "One small fee, nothing more"
                    },
                    landlord: {
                        film: "One walk-through on your phone",
                        energy: "Energy rating looked up for you",
                        deposit: "Deposit limit worked out",
                        free: "Free to list"
                    }
                },
                stamp: {
                    line1: "One small fee.",
                    line2: "Pay for nothing more"
                },
                switch: {
                    tenant: "Moving to France",
                    landlord: "Letting a place",
                    label: "Who is this page for?"
                },
                stations: {
                    film: {
                        tenant: {
                            title: "See it move.",
                            body: "Every room is photographed on site, and a filmed walk-through shows how the place fits together when the owner records one."
                        },
                        landlord: {
                            title: "Film it once.",
                            body: "Open the link on your phone, photograph each room and film one walk-through. Students see the place as it is, so the ones who write to you already know it."
                        }
                    },
                    check: {
                        title: "Checked once. Then deleted.",
                        tenant: {
                            body: "We read your documents, confirm what they say, and delete them. The landlord sees the result, never the papers. No guarantor? Visale is a free guarantee from Action Logement: see visale.fr to find out whether you qualify, and we will check your certificate."
                        },
                        landlord: {
                            body: "Applicants can have their identity and their income checked. You get a clear result, with no folder of strangers' papers to keep."
                        }
                    },
                    sign: {
                        title: "Signed from your phone.",
                        tenant: {
                            body: "The lease follows the official French model, with the deposit kept within the legal limit. You both sign online and each keep a copy."
                        },
                        landlord: {
                            body: "The lease is built from your listing on the official French model. You both sign online, with nothing to print or post."
                        }
                    },
                    fee: {
                        title: "One small fee. That's all.",
                        tenant: {
                            body: "Looking around and applying cost nothing. You pay Roomivo one small fee, once, and nothing after that."
                        },
                        landlord: {
                            body: "Listing your place is free. You pay Roomivo one small flat fee, once, and nothing after that."
                        }
                    }
                },
                thread: {
                    tenant: "From far away to the front door",
                    landlord: "From empty room to signed lease"
                },
                final: {
                    title: "Ready when you are.",
                    tenant: "Find a room",
                    landlord: "List my place"
                },
                screens: {
                    watch: {
                        tag: "Taken on site · 6 rooms",
                        title: "Studio · Lyon 7ᵉ",
                        rooms: "Entrance · Kitchen · Bedroom",
                        meta: "Furnished · free from 1 September",
                        button: "Apply for this room"
                    },
                    film: {
                        prompt: "Walk us through the place.",
                        hint: "Start at the front door and go room to room.",
                        recording: "Recording · 1:12",
                        finish: "Finish →"
                    },
                    scan: {
                        title: "Scan your passport",
                        note: "Read, checked, then deleted.",
                        frame: "Hold the photo page in the frame",
                        identity: "Identity checked",
                        rent: "Income checked against the rent"
                    },
                    applicant: {
                        message: "Someone applied for your studio.",
                        name: "Asha, arriving 1 September",
                        identity: "Identity checked",
                        rent: "Income checked against the rent",
                        visale: "Visale certificate checked",
                        accept: "Accept",
                        decline: "Not this time"
                    },
                    lease: {
                        title: "Your lease is ready",
                        note: "The official French model, filled in from the listing.",
                        button: "Sign"
                    },
                    fee: {
                        free: "Free",
                        fee: "One small fee, once",
                        title: "What you pay Roomivo",
                        nothing: "Nothing",
                        tenant: {
                            look: "Looking around",
                            apply: "Applying"
                        },
                        landlord: {
                            list: "Listing your place",
                            applications: "Receiving applications"
                        },
                        row: "Roomivo's fee",
                        after: "After that"
                    }
                }
            },
            hero: {
                badge: "Legal framework",
                colocation: "Flatshare",
                title: "Rent with proof, not promises",
                highlight: "proof",
                searchPlaceholder: "Where do you want to live?",
                searchButton: "Search",
                chips: {
                    identity: "Verified identities",
                    documents: "State-signed document checks",
                    media: "GPS-verified photos"
                }
            },
            subtitle: "Tenants prove they can pay. Landlords prove they're real. No one hands over documents — or a deposit — blind.",
            endorsement: {
                label: "Backed by",
                note: "Founded by Audencia student-entrepreneurs under the Statut National Étudiant-Entrepreneur (SNEE), PÉPITE Pays de la Loire."
            },
            getStarted: "Get Started",
            signIn: "Sign In",
            valueProp: {
                desc: "We connect landlords and tenants with verification technology that builds trust.",
                title: "Why Roomivo?",
                subtitle: "Built for the renters French housing leaves behind.",
                dossier: { title: "Evidence you can keep", desc: "Every verification ends in a watermarked, timestamped proof document — yours to download, and yours to use if a deal ever turns into a dispute." },
                proof: { title: "Landlords are verified too", desc: "The person behind the listing proves who they are before you visit. Know who you're paying before a single euro moves." },
                legal: { title: "French law, built in", desc: "Deposit caps, energy rules, compliant lease templates — enforced automatically, so you don't have to be a lawyer." },
                funds: { title: "Your Money Stays Yours", desc: "Roomivo never touches rent or deposits. You pay the other party directly — knowing exactly who they are." }
            },
            howItWorks: {
                pipeline: "Direct contact",
                title: "How it Works",
                subtitle: "From stranger to signed lease — every step verified",
                steps: {
                    profile: { title: "Get verified", desc: "A few minutes with your documents — then they're deleted. You keep the proof, whichever side of the lease you're on." },
                    matching: { title: "Search & apply", desc: "Tenants browse verified homes and apply with their proof. Landlords receive applications they can actually trust — no document emailing either way." },
                    lease: { title: "Sign & move in", desc: "Generate a lease that conforms to the official French model and sign it digitally. Both sides walk away with signed evidence." }
                }
            },
            stats: {
                listings: "Active Listings",
                landlords: "Verified Landlords",
                matches: "Recent Matches",
                cities: "Active Cities"
            },
            liveUpdates: "Live Platform Activity",
            cta: {
                tenant: { title: "Looking for a home?", desc: "Browse verified homes and apply in a few clicks.", button: "Browse Listings" },
                landlord: { title: "Are you a landlord?", desc: "List your property and find the perfect, verified tenant.", button: "List Property" }
            },
            compliance: {
                title: "French Data & Rental Law Compliance",
                subtitle: "Your data is managed in strict accordance with French regulations and European standards.",
                conservation: {
                    title: "Data Conservation",
                    desc: "Rental application dossiers are kept for a maximum of 3 years following the last contact or active rental, in accordance with CNIL guidelines."
                },
                deletion: {
                    title: "Right to Erasure",
                    desc: "You can request complete and irreversible deletion of your dossier and documents at any time. Verification data is wiped within 48 hours."
                },
                renewal: {
                    title: "Automated Lease & Renewal",
                    desc: "Lease notifications and rent indexing calculations are generated in compliance with the Loi Alur and Article 10 of the July 6, 1989 law."
                }
            },
            featured: {
                badge: "Explore",
                title: "Find a home in your city",
                subtitle: "Browse listings across France — every landlord and property goes through our verification checks.",
                view: "Browse listings",
                cities: {
                    paris: "Haussmannian apartments, studios and flatshares",
                    lyon: "Lofts and apartments from Presqu’île to Part-Dieu",
                    bordeaux: "Classic residences in the city centre and Chartrons"
                },
                mo: "mo",
                tags: {
                    verified: "GPS Verified",
                    popular: "Trending"
                }
            },
            footer: {
                backedBy: "Backed by",
                gdprCompliant: "GDPR compliant",
                privacyLink: "Privacy",
                secureConnection: "Secure connection",
                termsLink: "Terms",
                platform: "Platform",
                legal: "Legal",
                support: "Support",
                terms: "Terms of Sale",
                privacy: "Privacy Policy",
                notices: "Legal Notices",
                help: "Help",
                slogan: "Where your heart wants to live"
            }
        },
        ui: {
            stop: { done: 'Done', now: 'Current step', later: 'Coming up' },
        },
        navigation: {
            dashboard: "Dashboard",
            listings: "Browse",
            myProperties: "Properties",
            messages: "Inbox",
            leases: "My leases",
            checks: "Verification",
            mobile: "Mobile navigation",
            primary: "Primary navigation",
            home: "Go Home"
        },
        cookies: {
            badge: "Your privacy",
            categories: {
                analytics: {
                    content: "Anonymised, privacy-friendly statistics that help us find problems and improve the product.",
                    title: "Performance",
                },
                necessary: {
                    content: "Needed for sign-in, security (CSRF) and load balancing. They cannot be turned off.",
                    title: "Strictly necessary",
                },
            },
            sections: {
                categories: {
                    title: "Essential vs. optional",
                },
                management: {
                    content: "You stay in control. Most browsers let you block cookies, but blocking essential ones will end your Roomivo session.",
                    title: "Managing your preferences",
                },
            },
            title: "Cookie preferences",
            description: "We use cookies to make the site work and, if you agree, to measure how it is used. See our {{privacyLink}}.",
            privacyPolicy: "privacy policy",
            essential: {
                title: "Essential",
                description: "Authentication, security, core features"
            },
            analytics: {
                title: "Analytics",
                description: "Usage statistics, page performance"
            },
            preferences: {
                title: "Preferences",
                description: "Language, display settings"
            },
            actions: {
                acceptAll: "Accept all",
                essentialOnly: "Only what's needed",
                savePreferences: "Save my choices",
                customize: "Choose",
                close: "Close"
            }
        },
        common: {
            confirm: "Confirm",
            confirm_area: "Confirm search area",
            continue: "Continue",
            yes: "Yes",
            no: "No",
            errors: {
                failed: "The action could not be completed. Please try again.",
                unknown: "An error occurred. Please try again.",
            },
            immediate: "Immediate",
            language: "Language",
            saving: "Saving…",
            locale: "en-GB",
            error: {
                notFoundTitle: "Page Not Found",
                notFoundDesc: "The page you are looking for does not exist, has been moved, or is temporarily unavailable.",
                genericTitle: "Something Went Wrong",
                genericDesc: "An unexpected system error has occurred. Our engineering team has been notified.",
                tryAgain: "Try Again"
            },
            save: "Save",
            cancel: "Cancel",
            delete: "Delete",
            edit: "Edit",
            view: "View",
            manage: "Manage",
            viewAll: "View all",
            back: "Back",
            next: "Next",
            submit: "Submit",
            loading: "Loading...",
            recommended: "Recommended for your profile",
            requiredByLaw: "Required by Law",
            close: "Close",
            actions: {
                back: "Back",
                retry: "Try again",
                profile: "My Profile",
                verification: "ID Verification",
                documents: "Documents",
                help: "Help",
                toComplete: "To complete"
            },
            verification: {
                intl: {
                    toggle: { french: "French documents", international: "International documents" },
                    title: "International solvency",
                    subtitle: "Use documents from outside France — foreign income, savings, scholarship, sponsorship or a student loan.",
                    paths: { funds: "Funds / sponsorship", income: "Foreign income" },
                    docTypeLabel: "Document type",
                    docTypes: {
                        bank_statement: "Bank statement (personal or sponsor)",
                        scholarship_letter: "Scholarship award letter",
                        sponsorship_letter: "Sponsorship letter",
                        loan_approval: "Education loan approval"
                    },
                    fundsSourceLabel: "Whose funds?",
                    fundsSource: { self: "Mine", sponsor: "Sponsor / parent" },
                    rentLabel: "Monthly rent (€) — optional",
                    rentPlaceholder: "e.g. 700",
                    rentHint: "The rent you are aiming for. Landlords see your result only for places at or below it.",
                    fileSelect: "Select document",
                    fileFormats: "PDF, JPG or PNG, max 10MB",
                    errors: {
                        noFile: "Please select a document",
                        noConsent: "Please consent to automated document analysis to continue",
                        fundsCurrency: "Could not verify funds — currency unsupported. Try a EUR document.",
                        incomeCurrency: "Could not verify income — currency unsupported. Try a EUR document.",
                        generic: "Verification failed. Please try again."
                    },
                    bands: {
                        covers_12m_plus: "Funds checked — covers 12+ months of rent",
                        covers_6m: "Funds checked — covers 6–11 months of rent",
                        covers_3m: "Funds checked — covers 3–5 months of rent",
                        covers_under_3m: "Funds checked — covers under 3 months of rent",
                        amount_only: "Funds checked"
                    },
                    incomeVerified: "Income checked (fiscal capacity)",
                    successNote: "Your document was analysed and discarded — only the checked band is kept.",
                    submit: "Submit for verification",
                    submitting: "Verifying…"
                },
                title: "Profile Verification",
                email: "Email",
                questionnaire: "Questionnaire",
                identity: "Identity",
                employment: "Employment"
            },
            placeholders: {
                factualObservations: "Factual observations only — no opinions or accusations",
                universityName: "School name",
                fullName: "John Doe",
                bio: "A bit about yourself...",
                email: "name@company.com",
                phone: "+33 6 12 34 56 78",
                password: "••••••••",
                newPassword: "Enter new password",
                confirmPassword: "Confirm new password",
                delete: "Type DELETE",
                address: "Start typing an address in France…",
                addressLine2: "Apartment, suite, etc. (optional)",
                description: "Describe your property...",
                kitchenSink: "e.g. Kitchen Sink",
                school: "Enter your school/university name",
                city: "City (e.g., Paris, Lyon...)",
                guarantorName: "Guarantor full name (Optional)",
                guarantorEmail: "guarantor@email.com",
                tenantEmail: "tenant@email.com",
                workplaceAddress: "Start typing your workplace address...",
                year: "e.g., 1985",
                charges: "Ex: Eau froide, entretien parties communes...",
                disputeObservations: "Enter factual observations about the evidence...",
                search: "Search...",
                selectOption: "Select an option...",
                selectUniversity: "Select your university...",
                url: "https://..."
            },
            selected: "selected",
            noResults: "No results found for \"{{term}}\"",
            components: {
                addressAutocomplete: {
                    useTyped: "Use \"{{query}}\" as typed",
                    notFound: "Address not found? Enter it manually",
                    poweredBy: "Powered by OpenStreetMap",
                    noResults: "No addresses found",
                    restrictedTo: "Restricted to:"
                },
                qrCode: {
                    title: "Upload Property Photos",
                    description: "Scan this QR code with your phone to take the property photos on site",
                    codeLabel: "Verification Code:",
                    copyLinkLabel: "Or copy this link:",
                    copyButton: "Copy",
                    expiry: "This link expires on {{date}} at {{time}}",
                    instructions: {
                        title: "Instructions:",
                        step1: "Open the link on your mobile phone",
                        step2: "Allow camera and location permissions",
                        step3: "Take the photos at the property itself",
                        step4: "Take photos of each room",
                        step5: "Photos will be automatically watermarked with the address"
                    },
                    toast: {
                        copied: "Link copied to clipboard!"
                    }
                }
            }
        },
        verify: {
            identity: {
                title: "Identity Verification",
                description: "Verify your identity in compliance with French regulations.",
                selectDocType: "Select Document Type",
                passport: "Passport",
                idCard: "National Identity Card",
                residencePermit: "Residence Permit",
                driversLicense: "Driver's License",
                step1: "Scan the QR code with your mobile or continue here",
                step2: "Take a photo of your ID",
                step3: "Submit for secure validation",
                consentLabel: "I explicitly consent to the processing of my biometric data and identity document for verification purposes, in accordance with Roomivo's GDPR policy.",
                consentRequired: "Consent is required to proceed with identity verification."
            },
            biometricConsent: {
                title: "Your explicit consent",
                subtitle: "European law (GDPR Art. 9) requires your explicit consent before any biometric processing.",
                point1: "To verify your identity, we compare your selfie with the photo on your ID document. This is a biometric face-match.",
                point2: "Your images are processed transiently and deleted immediately after the check — whatever the outcome. Nothing biometric is stored.",
                point3: "You can refuse. Without the selfie step your identity simply is not checked — you keep full access to your account.",
                checkbox: "I explicitly consent to the processing of my biometric data (selfie face-match) for this identity verification.",
                accept: "I consent, continue",
                refuse: "Not now",
                submitting: "Recording…",
                error: "Could not record your consent. Please try again."
            },
            income: {
                title: "Income & Resources Verification",
                description: "To comply with French rental standards (rent should be max 33% of income), please verify your resources.",
                docGuide: "Depending on your situation:",
                studentGuide: "Student ID or enrollment certificate",
                cdiGuide: "Last 3 payslips (bulletins de paie) + last tax return (avis d'imposition)",
                freelanceGuide: "Kbis extract + last 2 tax returns",
                benefitsGuide: "Proof of social benefits (CAF / APL)",
                uploadTaxReturn: "Upload last French tax return (Avis d'imposition)",
                uploadPayslips: "Upload last 3 payslips",
                selectDocType: "Select resource document type",
                success: "Income verification submitted successfully!"
            },
            guarantor: {
                title: "Your guarantor",
                description: "Most landlords ask for someone or a scheme to guarantee the rent. Pick what you have.",
                visale: "Visale (Action Logement)",
                visaleDesc: "A free rent guarantee from Action Logement. Check your eligibility on visale.fr.",
                garantme: "Garantme (private company)",
                garantmeDesc: "A paid guarantee from a private company. Upload the certificate if you already have one.",
                physical: "A parent or friend",
                physicalDesc: "Someone who agrees in writing to pay the rent if you can't.",
                none: "No guarantor",
                noneDesc: "You can still apply. Many landlords will ask for a guarantee.",
                visaleLinkText: "Get your Visale certificate on visale.fr",
                garantmeLinkText: "Get your Garantme certificate on garantme.fr",
                uploadCertificate: "Upload Guarantee Certificate",
                certificate: {
                    visale: "Send your certified Visale visa. We read your name, the rent limits and the deadline to sign, then delete it.",
                    garantme: "Send your Garantme certificate. We read your name and its dates, then delete it.",
                },
                success: "Certificate checked.",
                verificationFailed: "Certificate could not be checked. Make sure the document is valid and the name matches your account.",
                deleteConfirm: "Remove this guarantor? Landlords will no longer see it.",
                removed: "Guarantor removed.",
                noneSaved: "Noted: you are applying without a guarantor.",
                current: "Your guarantor",
                backToChecks: "Back to my checks",
                state: {
                    checked: "Checked. The papers were read, then deleted.",
                    unread: "Papers sent, but not read. Send them again to have them checked.",
                    none: "You chose to apply without one.",
                },
                papers: {
                    title: "Your guarantor's papers",
                    intro: "Add one file with everything, or several files. We read them, tick off what we find, then delete them.",
                    steps: {
                        identity: "Identity",
                        identityHow: "A valid identity card, passport or driving licence.",
                        address: "Address",
                        addressHow: "The latest rent receipt or property tax notice, or an energy bill or home insurance certificate from the last 3 months.",
                        income: "Income",
                        incomeHow: "The last 3 payslips. Or a recent pension or benefits statement, or two years of business accounts.",
                        tax: "Tax notice",
                        taxHow: "The latest income tax notice, from France or abroad.",
                    },
                    consent: "My guarantor agrees to this: Google Gemini reads their papers automatically, then we delete the files. We keep what we read, encrypted, until every paper is in (30 days at most). After that we keep only their monthly income, encrypted, to tell landlords whether it is at least 3 times the rent. Landlords never see the amount.",
                    pick: "Choose the papers",
                    formats: "PDF or photos, 10 MB per file. Several files at once are fine.",
                    reading: "Reading {{name}}…",
                    tooBig: "{{name}} is over 10 MB. Send it in smaller parts.",
                    failed: "We couldn't read this file. Try again.",
                    done: "Your guarantor's papers are checked.",
                    notCounted: "These papers don't count:",
                    refusal: "{{kind}}: {{reason}}",
                    readNow: "Send the papers again",
                    erase: "Erase these papers and start again",
                    kinds: {
                        french_id_card: "Identity card",
                        foreign_id_card: "Identity card",
                        passport: "Passport",
                        driving_licence: "Driving licence",
                        residence_permit: "Residence permit",
                        rent_receipt: "Rent receipt",
                        utility_bill: "Energy or water bill",
                        home_insurance: "Home insurance",
                        property_tax_notice: "Property tax notice",
                        payslip: "Payslip",
                        pension_statement: "Pension statement",
                        benefits_statement: "Benefits statement",
                        accounts: "Business accounts",
                        tax_notice: "Tax notice",
                        bank_details: "Bank details (RIB)",
                        bank_statement: "Bank statement",
                        lease: "Lease",
                        employment_contract: "Work contract",
                        employer_certificate: "Employer's letter",
                        other: "Another paper",
                    },
                    reasons: {
                        not_needed: "leave it out, you don't need it here. We kept nothing from it.",
                        not_an_id: "send an identity card, a passport or a driving licence instead.",
                        unknown_paper: "we didn't recognise it.",
                        no_name: "we couldn't read the name on it.",
                        unreadable_date: "we couldn't read its date.",
                        expired_id: "it has expired.",
                        old_payslip: "it is too old. Send the last three.",
                        no_amount: "we couldn't read the amount.",
                        old_tax_notice: "it is too old. Send the latest one.",
                        old_address: "it is too old. Send a recent one.",
                        old_income: "it is too old. Send a recent one.",
                        own_paper: "it is in your name. A guarantor must be someone else.",
                        other_person: "the name differs from the other papers. They must all belong to the same person.",
                    },
                },
            },
            capture: {
                title: "Secure Capture",
            },
        },
        errors: {
            somethingWentWrong: "Something went wrong",
            tryAgain: "Try Again",
            goToDashboard: "Go to Dashboard",
        },
        gate: {
            modal: {
                later: "Later",
                footerNote: "Your data is encrypted and never shared without consent",
                tenant: {
                    identity: {
                        title: "Verify Your Identity to Apply",
                        description: "Landlords trust checked tenants. Complete ID verification to submit your application.",
                        benefit1: "Landlords see that your identity was checked",
                        benefit2: "You only check once, then apply anywhere on Roomivo",
                        benefit3: "Takes only 2 minutes with your ID",
                        cta: "Verify Now",
                    },
                    income: {
                        title: "Verify Your Income",
                        description: "Show landlords you can afford this property.",
                        benefit1: "Secure bank connection or pay stub upload",
                        benefit2: "Your data is encrypted and private",
                        benefit3: "Increases approval chances significantly",
                        cta: "Verify Income",
                    },
                    default: {
                        title: "Verification Required",
                        description: "Complete verification to continue.",
                        cta: "Verify Now",
                    },
                },
                landlord: {
                    identity: {
                        title: "Verify Your Identity",
                        description: "Tenants only share their checked profiles with checked landlords.",
                        benefit1: "Access full tenant profiles and documents",
                        benefit2: "Your listings show that your identity was checked",
                        benefit3: "Build trust with prospective tenants",
                        cta: "Verify Now",
                    },
                    property_docs: {
                        title: "Check your property papers",
                        description: "Upload a property document to accept applications. We check that the name on it matches yours: this shows you control the property, not that you own it.",
                        benefit1: "Title deed or property certificate",
                        benefit2: "Required before signing leases",
                        benefit3: "Protects both you and tenants",
                        cta: "Upload Documents",
                    },
                    default: {
                        title: "Verification Required",
                        description: "Complete verification to continue.",
                        cta: "Verify Now",
                    },
                },
            },
        },
        // Onboarding
        onboarding: {
            progress: {
                label: "Your progress",
                start: "Getting started",
                middle: "Halfway",
                end: "Nearly done"
            },
            intro: {
                lead: "Welcome to",
                accent: "Roomivo.",
                sub: "A few quick questions so your space shows what matters to you. About two minutes, and you can skip any of them.",
                roleLabel: "Who is this account for?",
                pickRole: "Choose who this account is for.",
                termsBefore: "I accept the",
                termsLink: "Terms",
                termsMiddle: "and I have read",
                privacyLink: "how my data is used",
                start: "Start",
                starting: "One moment...",
                loading: "Loading your answers...",
                inviteFrom: "Invitation from {{name}}",
                inviteOpen: "Open the invitation"
            },
            stepLabel: "Personalisation",
            roleDescriptions: {
                tenant: "Looking for a home",
                landlord: "Renting out property",
                property_manager: "Professional manager"
            },
            welcome: "Welcome to Roomivo.",
            letsStart: "Let's start with your name",
            ready: "Ready to find your perfect home? We'll ask a few quick questions to personalize your experience.",
            timeEstimate: "~2 mins to complete setup",
            saving: "Saving...",
            getStarted: "Get Started",
            skip: "Skip for now",
            pendingInvites: "Pending Invitations",
            teamInvite: "Team Invitation",
            view: "View",
            error: {
                complete: "We could not save your answers. Please try again.",
                roleSwitch: "We could not save who this account is for. Please try again.",
                resumeFailed: "We couldn't restore your previous answers. You may need to start again.",
                enterName: "Please enter your full name to continue.",
                savingName: "Failed to save name. Please try again.",
                acceptTerms: "Please accept the Privacy Policy and Terms of Service to continue."
            },
            roleSelection: "I am a...",
            roleDesc: "Select your primary role to customize your experience.",
            termsLabel: "I agree to the",
            and: "&",
            privacyPolicy: "Privacy Policy",
            termsOfService: "Terms of Service",
            title: "Welcome to Roomivo",
            back: "Back",
            continue: "Continue",
            processing: "Saving your answers...",
            step: "Question {{current}} of {{total}}",
            university: {
                manualTitle: "Manual University Entry",
                help: "This helps us find properties near your campus",
                other: "Other / My school isn't listed",
            },
            radius: {
                centeredOn: "Centered on {{city}} — ",
                centeredWorkplace: "Centered on your workplace — ",
                help: "drag the pin to select your target search area, and use the slider to adjust your commute radius.",
                areaSize: "Search Area Size",
                commuteDesc: "Maximum commute distance"
            },
            questions: {
                tenant: {
                    situation: {
                        question: "What describes your situation best?",
                        options: {
                            student: "🎓 Student",
                            young_professional: "💼 Young Professional",
                            self_employed: "💻 Freelance / Independent",
                            retired: "👴 Retired",
                            other: "❓ Other"
                        }
                    },
                    languages: { question: "What languages do you speak?" },
                    contract_type: {
                        question: "Employment status?",
                        options: { cdi: "CDI (Permanent)", cdd: "CDD (Fixed-term)", internship: "Internship", self_employed: "Self-employed", student: "Student", other: "Other" }
                    },
                    income: { question: "Net monthly income?" },
                    university: { question: "Which university or school are you attending?" },
                    workplace: { question: "Where do you work?" },
                    location_preference: { question: "Where would you like to live?" },
                    budget: { question: "What's your maximum monthly budget?" },
                    furnished_preference: {
                        question: "Furnished or unfurnished?",
                        options: { furnished: "Furnished", unfurnished: "Unfurnished", no_preference: "No preference" }
                    },
                    min_surface_area: { question: "Minimum space needed?" },
                    guarantor_type: {
                        question: "Guarantor status?",
                        options: { visale: "Visale", garantme: "GarantMe", parents: "Parents", bank: "Bank Guarantee", none: "No Guarantor" }
                    },
                    transport_needs: {
                        question: "Transport connectivity needed?",
                        options: { metro: "Metro", bus: "Bus", rer: "RER/Train", bike: "Bike Station" }
                    },
                    service_needs: {
                        question: "Nearby services needed?",
                        options: { grocery: "Grocery", hospital: "Hospital", pharmacy: "Pharmacy", atm: "ATM" }
                    },
                    must_have_amenities: {
                        question: "Must-have amenities? (Pick 3)",
                        options: { fiber: "Fiber Internet", parking: "Parking", balcony: "Balcony", elevator: "Elevator", laundry: "Laundry", dishwasher: "Dishwasher" }
                    },
                    living_arrangement: {
                        question: "Who will you be living with?",
                        options: { solo: "Just me", couple: "As a couple", roommates: "With roommates", family: "With family" }
                    },
                    move_in_timeline: {
                        question: "How soon do you want to move in?",
                        options: {
                            asap: "ASAP (within 1 week)",
                            soon: "Soon (within 2-4 weeks)",
                            flexible: "Flexible (1-3 months)",
                            browsing: "Just browsing for now"
                        }
                    },
                    has_pets: {
                        question: "Do you have pets?",
                        options: { yes: "Yes", no: "No" }
                    },
                    is_smoker: {
                        question: "Are you a smoker?",
                        options: { yes: "Yes", no: "No" }
                    },
                    caf_preference: {
                        question: "Are you looking for CAF-eligible properties?",
                        options: { yes: "Yes, I need CAF/APL", no: "No preference" }
                    }
                },
                landlord: {
                    property_count: {
                        question: "How many properties do you own or manage?",
                        options: {
                            "1_4": "1-4 properties",
                            "5_100": "5-100 properties",
                            "100_plus": "100+ properties"
                        }
                    },
                    challenge: {
                        question: "What's your biggest challenge right now?",
                        options: {
                            finding_tenants: "Finding reliable tenants quickly",
                            avoiding_fraud: "Avoiding bad tenants / fraud",
                            regulations: "Understanding rental regulations",
                            all: "All of the above"
                        }
                    },
                    location: {
                        question: "Where are your properties located?",
                        placeholder: "e.g., Paris, Lyon, Nationwide..."
                    },
                    urgency: {
                        question: "When do you need to fill your next vacancy?",
                        options: {
                            urgent: "Urgently (within 2 weeks)",
                            soon: "Soon (within 1 month)",
                            planning: "Planning ahead (1-3 months)",
                            exploring: "Just exploring for now"
                        }
                    },
                    property_location: { 
                        question: "Where is your property located?",
                        description: "Enter the full address to verify ownership and synchronize with local tax registers."
                    },
                    rooms: {
                        question: "How many rooms?",
                        options: { studio: "Studio", "1_bed": "1 Bedroom", "2_bed": "2 Bedrooms", "3_plus": "3+ Bedrooms" }
                    },
                    property_size: { question: "Property size?" },
                    furnished_prop: {
                        question: "Is the property furnished?",
                        options: { furnished: "Furnished", unfurnished: "Unfurnished" }
                    },
                    tenant_types: {
                        question: "Preferred tenant profiles?",
                        options: { student: "Students", employee: "Employees", freelancer: "Freelancers", family: "Families" }
                    },
                    guarantees: {
                        question: "Accepted guarantees?",
                        options: { visale: "Visale", garantme: "GarantMe", parents: "Parents", bank: "Bank Guarantee" }
                    },
                    rules: {
                        question: "House rules?",
                        options: { no_smoking: "No Smoking", no_pets: "No Pets", no_parties: "No Parties", no_preference: "No preference" }
                    },
                    caf_eligibility: {
                        question: "Is your property eligible for CAF housing assistance?",
                        options: { yes: "Yes, it is eligible", no: "No / I don't know" }
                    }
                }
            }
        },

        actionCenter: {
            allInOrder: "All is in order",
            noUrgentAction: "No urgent action required"
        },
        emailVerification: {
            loading: "Loading...",
            title: "Verify Your Email",
            sentMessage1: "We've sent a verification link to",
            sentMessage2: " Please check your inbox and click the link to continue.",
            success: "Verification email sent!",
            sending: "Sending...",
            resendButton: "Resend Verification Email",
            alreadyVerified: "I've verified my email →",
            differentAccount: "Sign in with a different account",
            spamFolder: "Can't find the email? Check your spam folder or request a new one.",
            bannerText: "Verify your email to secure your account and unlock all features. Link sent to",
            bannerResend: "Resend Link",
            bannerSending: "Sending...",
            bannerSuccess: "Sent!",
            bannerVerified: "Refresh"
        },

        visitBooking: {
            title: "Schedule a Visit",
            success: { booked: "Visit booked successfully!" },
            error: { bookingFailed: "Booking failed. Slot might be taken." },
            confirmed: {
                title: "Visit Confirmed!",
                desc: "Your virtual tour is scheduled. You will receive an email confirmation.",
                joinButton: "Join Video Call",
                secureLink: "Secure link via Jitsi Meet"
            },
            selectRoomDesc: "Which room would you like to visit?",
            slotsAvailable: "slot{{count}} available",
            backToRooms: "Back to rooms",
            noSlots: "No availability listed yet.",
            bookingInProgress: "Booking...",
            confirmButton: "Confirm Visit",
            reserveInstantly: "Reserve this slot instantly.",
            selectTimeSlot: "Select a time slot."
        },

        // Dashboard
        tenantHome: {
            greeting: "Bonjour, {{name}}.",
            greetingPlain: "Bonjour.",
            title: "Your way to the",
            accent: "front door.",
            loading: "Loading your progress",
            error: {
                title: "We couldn't load your progress.",
                body: "Check your connection, then try again.",
                retry: "Try again",
            },
            next: {
                label: "Your next step",
                identity: {
                    title: "Check your identity.",
                    body: "A photo ID and a live selfie. We keep the result and delete the photos.",
                    cta: "Do it now",
                },
                guarantee: {
                    title: "Add your Visale certificate.",
                    body: "It's a free guarantee for your rent. If you don't have one, add your income instead.",
                    cta: "Do it now",
                },
                income: {
                    title: "Add your income.",
                    body: "We read your papers, keep the result and delete the papers.",
                    cta: "Do it now",
                },
                sign: {
                    title: "Read and sign your lease.",
                    body: "{{property}} said yes. Take your time: nothing is signed until you both sign.",
                    cta: "Read the lease",
                },
                find: {
                    title: "Find a room.",
                    body: "Look around and apply for the places you like. Your checks go with every application.",
                    cta: "Find a room",
                },
                applications: {
                    title: "See where your applications stand.",
                    body: "Each one shows whether the owner has answered.",
                    cta: "See my applications",
                },
            },
            stops: {
                label: "Your four stops",
                find: {
                    title: "Find a room",
                    savedOne: "1 saved",
                    savedMany: "{{count}} saved",
                    sentOne: "1 application sent",
                    sentMany: "{{count}} applications sent",
                    none: "No application sent yet",
                    accepted: "{{property}} said yes.",
                    applications: "See my applications",
                    search: "Search rooms",
                },
                checked: {
                    title: "Checked once",
                    identity: "Identity",
                    identityTodo: "Identity · to do",
                    income: "Income",
                    incomeTodo: "Income · to do",
                    guarantor: "Guarantor",
                    guarantorSent: "Guarantor · papers sent",
                    guarantorNone: "No guarantor",
                    guarantorOptional: "Guarantor · optional",
                    link: "Open my checks",
                },
                sign: {
                    title: "Sign the lease",
                    later: "Opens when a landlord says yes.",
                    preparing: "{{property}} said yes. The owner is preparing the lease.",
                    ready: "Your lease is ready to read.",
                    youSigned: "You have signed. The owner signs next.",
                    done: "Signed by you both.",
                    link: "Read the lease",
                },
                move: {
                    title: "Move in",
                    body: "A room-by-room check-in you both sign.",
                },
            },
            sees: {
                title: "What landlords will see",
                identity: "Identity checked",
                identityDetail: "Photo ID read, with a live selfie",
                identityTodo: "Identity: not checked yet",
                income: "Income checked",
                incomeDetail: "Read from your papers. No amount is shared.",
                incomeTodo: "Income: not added yet",
                guarantor: "Guarantee certificate checked",
                guarantorSent: "Guarantor papers sent",
                note: "Never the document, never the amount.",
                stampLine1: "Checked once.",
                stampLine2: "Then deleted",
            },
            bands: {
                ratio3: "3 times the rent or more",
                ratio25: "Between 2.5 and 3 times the rent",
                ratio2: "Between 2 and 3 times the rent",
                ratioUnder2: "Less than 2 times the rent",
                incomeOnly: "Checked without a rent to compare",
                funds12: "Covers 12 months of rent or more",
                funds6: "Covers 6 to 12 months of rent",
                funds3: "Covers 3 to 6 months of rent",
                fundsUnder3: "Covers less than 3 months of rent",
                fundsOnly: "Funds checked without a rent to compare",
                loanApproved: "Student loan approved, not yet paid out",
            },
            messages: {
                one: "You have 1 unread message.",
                many: "You have {{count}} unread messages.",
                link: "Open messages",
            },
            applied: {
                back: "Back to home",
                title: "Your",
                accent: "applications.",
                sentOne: "One application sent.",
                sentMany: "{{count}} applications sent.",
                find: "Find a room",
                loading: "Loading your applications",
                error: {
                    title: "We couldn't load your applications.",
                    body: "Check your connection, then try again.",
                    retry: "Try again",
                },
                empty: {
                    title: "Nothing sent yet.",
                    body: "When you apply for a room, it appears here with the owner's answer.",
                    cta: "Find a room",
                },
                sent: "Sent {{date}}",
                untitled: "A room",
                steps: {
                    label: "Where this application stands",
                    sent: "Sent",
                    review: "Under review",
                    answer: "Their answer",
                },
                ownerSees: "The owner sees",
                chips: {
                    identity: "Identity checked",
                    identityTodo: "Identity not checked",
                    income: "Income checked",
                    incomeTodo: "Income not added",
                    guarantor: "Guarantor checked",
                    intro: "Your introduction",
                },
                addChecks: "Add my checks",
                listing: "See the listing",
                withdraw: "Withdraw",
                withdrawLabel: "Withdraw your application for {{property}}",
                accepted: {
                    label: "Accepted · {{date}}",
                    title: "{{property}} said",
                    accent: "yes.",
                    ready: "Your lease is ready to read. Take your time: nothing is signed until you both sign.",
                    youSigned: "You have signed. The owner signs next.",
                    signed: "Signed by you both.",
                    preparing: "The owner is preparing the lease. It will appear here when it is ready.",
                    cta: "Read the lease",
                    also: "Also said yes",
                },
                unavailable: {
                    label: "No longer available",
                    body: "This home was let to someone else or taken down. It says nothing about your application.",
                },
                declined: {
                    label: "Not this time",
                    body: "The owner chose someone else. Your checks still count for your next application.",
                    link: "See other rooms",
                },
                withdrawn: {
                    label: "Withdrawn",
                    body: "You withdrew this application.",
                },
                dialog: {
                    title: "Withdraw this application?",
                    body: "The owner will be told, and you can't undo this.",
                    cancel: "Keep it",
                    confirm: "Withdraw",
                    working: "Withdrawing…",
                },
                toast: {
                    withdrawn: "Application withdrawn.",
                    withdrawError: "We couldn't withdraw it. Please try again.",
                },
            },
        },
        dashboard: {
            agency: {
                accessManagement: "Access management",
                activeMandates: "Active mandates",
                activeMandatesCount: "Managing {{count}} active mandates",
                applications: "Pending applications",
                avgRentalTime: "Avg. time to rent",
                bulkImport: "Bulk import",
                carteG: "Carte G licence",
                carteGRequired: "French professional licence required",
                compliance: "Company compliance",
                csvXml: "CSV / XML",
                daysSuffix: "d",
                enterpriseActions: "Agency tools",
                erpIntegration: "ERP integration",
                export: "Export CSV",
                kbisRegistration: "Kbis extract",
                kbisRequired: "Extract less than 3 months old required",
                leased: "Leased",
                managedRevenue: "Managed revenue",
                mandateManagement: "Mandate management",
                overview: "Overview",
                team: "Team",
                title: "Agency dashboard",
                uploadCarteG: "Upload",
                uploadKbis: "Upload",
                verifiedLicense: "Checked manager licence",
                verifiedStatus: "Checked status",
                viewAllProperties: "View all properties",
                webhooksApi: "Webhooks API",
                welcome: "Welcome back",
            },
            roles: {
                landlord: "Landlord",
                tenant: "Tenant",
            },
            sections: {
                analytics: "Portfolio analytics",
                facilitation: "Facilitation",
            },
            properties: {
                portfolioManagement: "Property management",
                yourProperties: "Your properties",
                description: "Manage your listings and track how your properties perform.",
                addProperty: "Add a property",
                listingsCount: "{{count}} listings",
                filters: {
                    all: "All",
                    draft: "Drafts",
                    active: "Active",
                },
                emptyTitle: "No properties found",
                emptyDescription: "You haven't added a property yet. Start now to find your future tenants.",
            },
            title: "Dashboard",
            welcome: "Welcome",
            welcome_desc: "Here's what's happening with your rental journey today.",
            logout: "Sign out",
            points: "Points",
            progress: "Progress",
            complete: "Complete",
            pending: "Pending",
            role: {
                title: "Active role",
                landlord: "Landlord Mode",
                tenant: "Tenant Mode"
            },
            roleSwitcher: {
                title: "Roles",
                currentSession: "Current Session",
                switchTo: "Switch To",
                unlockNew: "Unlock New Role",
                unlockWorkspace: "Unlock Workspace",
                roles: {
                    tenant: "Tenant",
                    landlord: "Landlord",
                    property_manager: "Agency"
                }
            },
            stats: {
                unread: "Unread messages",
                properties: "Properties",
                propertiesDesc: "All your listings",
                activeListings: "Active",
                activeDesc: "Live on platform",
                pendingApplications: "Pending Applications",
                drafts: "Drafts",
                draftsDesc: "Pending publication",
                views: "Total Views",
                viewsDesc: "All time",
                trustScore: "Trust Score",
                complete: "Complete verifications to boost your score",
                verified: "Your trust score is perfect!",
                improve: "Improve Score"
            },
            compliance: {
                title: "French Law Compliance",
                alur: "Loi ALUR",
                depositCountdown: "Deposit Return: {{days}} days remaining",
                depositReturned: "Deposit returned",
                depositOverdue: "Deposit return overdue by {{days}} days",
                rentControl: "Rent Control (Encadrement)",
                rentWithinLimit: "Within zone reference rent",
                rentExceeded: "Exceeds zone limit by {{amount}}€/mo",
                dpe: "Energy Rating (DPE)",
                dpeBanWarning: "Class {{rating}} properties banned for lease from {{year}}",
                noIssues: "No issues in the checks we run",
                checksRun: "Checked: energy rating (DPE class F or G), rent above the reference rent where one applies, deposit return deadlines and lease end notices. This is not a full legal review.",
                noticePeriod: "Notice Period (Préavis)",
                noticeExpiring: "Lease ends in {{days}} days (Notice period active)",
                noticeFurnished: "1 month notice (Furnished)",
                noticeUnfurnished: "3 months notice (Unfurnished)"
            },
            alerts: {
                title: "Landlord Action Center",
                empty: "No urgent actions. Perfect morning coffee status! ☕",
                resolve: "Resolve",
                critical: "Critical",
                warning: "Warning",
                info: "Info"
            },
            quickActions: {
                help: "Guides",
                search: "Search",
                title: "Quick Actions",
                my_disputes: "My Disputes",
                property_disputes: "Property Disputes",
                disputes: "Disputes",
                applications: "Applications",
                browse: { title: "Browse Properties", desc: "Find your next home" },
                newProperty: { title: "New Property", desc: "List a new property" },
                verify: { title: "Complete Verification", desc: "Verify your identity" },
                messages: { title: "Messages", desc: "View inbox" },
                onboarding: { title: "Onboarding", desc: "Complete your profile" },
                team: { title: "Team Management", desc: "Manage collaborators" },
                analytics: { title: "Analytics", desc: "Portfolio performance" }
            },
            verification: {
                title: "Verification",
                email: "Email Verification",
                identity: "Identity Verification",
                employment: "Employment Verification",
                verified: "Checked",
                pending: "Pending",
                start: "Start Verification",
                progressLabel: "Verification Progress",
                resend: "Resend Email",
                sending: "Sending...",
                toast: {
                    success: "Verification email sent! Check your inbox."
                },
                secureSubtitle: "Secure Identity & Document Verification",
                verification: {
                    title: "Verification Status",
                    pageTitle: "Verification",
                    backToDashboard: "Back to Dashboard",
                    progressLabel: "Verification Progress",
                    email: "Email",
                    identity: "Identity",
                    employment: "Employment",
                    ownership: "Ownership",
                    verified: "Checked",
                    pending: "Pending",
                    start: "Start",
                    resend: "Resend",
                    sending: "Sending...",
                    tabs: {
                        identity: "Identity Verification",
                        employment: "Employment Verification",
                        income: "Income Verification",
                        guarantor: "Guarantor Verification",
                        property: "Property papers check"
                    },
                    identityTitle: "Identity Verification",
                    propertyTitle: "Property papers",
                    resourceTitle: "Resource Verification",
                    identityDesc: "Capture live photos of your government-issued ID.",
                    propertyDesc: "Upload a document for this property, such as the property tax notice. We check that the name on it matches yours; this does not prove ownership.",
                    resourceDesc: "Upload your professional or financial documents.",
                    success: {
                        identity: "Identity Checked!",
                        identityMsg: "Your identity has been successfully checked. You now have full access to high-trust rental listings.",
                        employment: "Employment Checked!",
                        employmentMsg: "Your employment has been successfully checked. This significantly improves your profile standing."
                    },
                    status: {
                        title: "Session Status",
                        awaiting: "Awaiting Capture",
                        synced: "Synchronized with Cloud",
                        live: "Live Connection Active",
                        expiresAt: "Expires at"
                    },
                    instructions: {
                        title: "Instructions",
                        step1: "Open your phone camera & scan QR",
                        step2: "Choose your document type",
                        step3: "Capture clear photos of front & back",
                        step4: "Wait for this screen to auto-sync"
                    },
                    steps: {
                        detectedProfile: "Current Profile Situation",
                        selectType: "1. Select Document Type",
                        secureCapture: "2. Secure Capture"
                    },
                    actions: {
                        back: "Back to Dashboard",
                        retake: "Retake Photos",
                        uploadSecurely: "Securely Upload & Verify",
                        uploading: "Uploading & Verifying...",
                        mobileWaiting: "Waiting for mobile capture...",
                        generatingSession: "Generating secure session...",
                        copy: "Copy",
                        copyLink: "Copy Link",
                        howItWorks: "How it works:",
                        scanQr: "Scan the QR code with your phone",
                        selectDoc: "Select your document type",
                        takePhoto: "Take a clear photo of the document",
                        autoUpdate: "This page will update automatically",
                        chooseDoc: "Choose a document...",
                        activateCamera: "Activate ID Camera",
                        selectDrop: "Select or Drop Document",
                        fileTypes: "PDF, JPG, or PNG max 10MB",
                        securing: "Securing Document...",
                        submit: "Submit for Verification"
                    },
                    errors: {
                        sessionCreationFailed: "Failed to create verification session",
                        missingSelection: "Please select a document type and capture/upload all required photos",
                        validationError: "Validation error",
                        uploadFailed: "Upload failed. Please try again."
                    },
                    property: {
                        loading: "Loading properties...",
                        select: "Select Property",
                        choose: "Choose a property...",
                        notFound: "No properties found. Please add a property first.",
                        count: {
                            few: "1 - 4 Properties",
                            medium: "5 - 100 Properties",
                            many: "100+ Properties"
                        }
                    },
                    progress: {
                        title: "Verification Progress",
                        email: "Email",
                        identity: "Identity",
                        employment: "Employment",
                        ownership: "Ownership",
                        trustScore: "Trust Score",
                        boost: "Complete verification to boost score",
                        max: "Maximum Trust Score Achieved"
                    }
                }
            },
            inbox: {
                subtitle: "All your rental conversations in one place",
                title: "Inbox",
                unread: "unread",
                viewAll: "View all",
                empty: "No messages yet",
                emptyDesc: "Your conversation history with tenants and landlords will appear here.",
                selectPrompt: "Select a conversation",
                selectDesc: "Click on a conversation to see messages",
                searchPlaceholder: "Search...",
                secure: "Secure Communications",
                encrypted: "Encrypted connection",
                filters: {
                    all: "All",
                    active: "Active",
                    archived: "Archived"
                },
                status: {
                    noConversations: "No Conversations",
                    noConversationsDesc: "You don't have any messages yet. Questions about a home and their replies will appear here.",
                    deletedUser: "Deleted account"
                },
                time: {
                    yesterday: "Yesterday"
                },
                tenant: {
                    activity: "My Activity",
                    applications: "Applications",
                    visits: "Scheduled Visits",
                    favorites: "Favorites",
                    activeDisputes: "Active Disputes",
                    discover: "Discover",
                    recentSearches: "Recent Searches",
                    noSearches: "You haven't made any searches yet.",
                    searchButton: "Search for a property"
                },
                landlord: {
                    welcome: "Welcome, {{name}}",
                    title: "Landlord Dashboard",
                    gettingStarted: "Getting Started",
                    gettingStartedDesc: "Add your first property to start receiving applications",
                    addProperty: "Add a Property",
                    portfolio: "My Portfolio",
                    activeProperties: "Active Properties",
                    applications: "Applications",
                    visits: "Scheduled Visits",
                    messages: "Messages",
                    activeDisputes: "Active Disputes",
                    analytics: "Analytics",
                    viewsMonth: "Views This Month",
                    occupancyRate: "Occupancy Rate",
                    revenue: "Monthly Revenue",
                    viewDetailed: "View detailed analytics",
                    myTeam: "My Team",
                    collaborate: "Collaborate efficiently",
                    collaborateDesc: "Invite collaborators to manage your properties together.",
                    inviteMember: "Invite a Member",
                    recentMessages: "Recent Messages",
                    noMessages: "No new messages yet."
                },
                agency: {
                    enterpriseActions: "Enterprise Actions",
                    bulkImport: "Bulk Import",
                    csvXml: "CSV / XML",
                    erpIntegration: "ERP Integration",
                    webhooksApi: "Webhooks API",
                    team: "Team",
                    accessManagement: "Access Management",
                    overview: "Overview",
                    activeMandates: "Active Mandates",
                    leased: "Leased",
                    applications: "Applications",
                    webhooks: "Webhooks",
                    members: "Members",
                    analytics: "Analytics",
                    export: "Export",
                    totalViews: "Total Views",
                    conversionRate: "Conversion Rate",
                    avgRentalTime: "Avg. Rental Time",
                    daysSuffix: "d",
                    managedRevenue: "Managed Revenue",
                    recentActivity: "Recent Activity",
                    noActivity: "No recent activity",
                    compliance: "Compliance & Verifications",
                    kbisRegistration: "Kbis Registration",
                    verifiedStatus: "Checked Company Status",
                    kbisRequired: "Extract less than 3 months old required",
                    uploadKbis: "Upload Kbis",
                    carteG: "Carte G (Professional License)",
                    verifiedLicense: "Checked Property Management License",
                    carteGRequired: "Required for property management in France",
                    uploadCarteG: "Upload Carte G"
                }
            },
            
            globalFooter: {
                terms: "Terms of Service",
                privacy: "Privacy & CNIL",
                cookies: "Cookie Policy",
                gdpr: "GDPR Rights",
                help: "Help Center",
                rights: "All rights reserved."
            },
            landlord: {
                addProperty: "Add a property",
                collaborateDesc: "Invite collaborators to manage your properties together.",
                gettingStarted: "Getting started",
                gettingStartedDesc: "Add your first property to start receiving applications, in line with French rental law (ALUR).",
                inviteMember: "Manage team",
                myTeam: "Collaborators",
                revenue: "Monthly revenue",
                title: "Landlord dashboard",
                visits: "Scheduled visits",
                welcome: "Welcome, {{name}}",
                subtitle: "Landlord Dashboard",
                onboarding: {
                    title: "Getting Started",
                    desc: "Add your first property to start receiving applications",
                    button: "Add Property"
                },
                sections: {
                    quickActions: "Quick Actions",
                    portfolio: "My Portfolio",
                    visits: "Visit Management",
                    analytics: "Analytics",
                    team: "My Team",
                    inbox: "Recent Messages"
                },
                widgets: {
                    visits: {
                        title: "Manage Visit Availability",
                        desc: "Define your visit slots to allow tenants to book.",
                        date: "Date",
                        startTime: "Start Time",
                        add: "Add Slot",
                        available: "Available Slots",
                        noSlots: "No slots defined yet.",
                        booked: "Booked"
                    }
                }
            }
        },
        landlordHome: {
            greeting: "Bonjour, {{name}}.",
            greetingNoName: "Bonjour.",
            title: "From empty room to",
            accent: "signed lease.",
            loading: "Loading your places",
            next: {
                label: "Your next step",
                oneApplied: "Someone applied",
                manyWaiting: "{{count}} applicants waiting",
                oneTitle: "{{name}} applied for {{place}}.",
                manyTitle: "Read them and answer.",
                readAnswer: "Read and answer",
                seeAll: "See all {{count}} applicants",
                resultsOnly: "You see results, never their papers.",
                verifyTitle: "Check your identity to read them.",
                verifyBody: "Applicants share their checks only with landlords who have checked their own identity.",
                verifyAction: "Check my identity",
                leaseLabel: "You said yes",
                leaseTitle: "Build the lease with {{name}}.",
                leaseBody: "It fills itself in from your listing, on the official French model.",
                leaseAction: "Build the lease",
                signTitle: "The lease for {{place}} is not fully signed yet.",
                signBody: "Add the document if you have not done so, sign it, and see whether your tenant has signed.",
                signAction: "Open my leases",
                listTitle: "List your place.",
                listBody: "Add the basics, then photograph each room and film one walk-through on your phone. Listing is free.",
                listAction: "List your place",
                filmTitle: "Film {{place}}.",
                filmBody: "Open the link on your phone, photograph each room and film one walk-through. Students see the place as it is.",
                filmAction: "Film it",
                publishTitle: "Publish {{place}}.",
                publishBody: "It is filmed. Check the details and publish it so students can apply.",
                publishAction: "Finish and publish",
                calmLabel: "All quiet",
                calmTitle: "Nothing to do right now.",
                calmBody: "We will let you know when someone applies.",
            },
            thread: {
                label: "{{place}}, stop by stop",
                labelNoPlace: "Your place, stop by stop",
                filmed: "Filmed",
                filmedNow: "Photograph each room and film one walk-through on your phone.",
                applicants: "Applicants",
                applicantsWaiting: "{{count}} waiting for your answer",
                applicantsNone: "No applications yet.",
                applicantsUnpublished: "Students can apply once the listing is published.",
                applicantsDone: "You said yes to an applicant.",
                seeApplicants: "See applicants",
                seeLease: "Open my leases",
                lease: "The lease",
                leaseLater: "Built from your listing once you say yes.",
                leaseNow: "Build it from the application you accepted.",
                leaseDrafted: "Built. Waiting for both signatures.",
                leaseSigned: "Signed by you both.",
                moveIn: "Move-in day",
                moveInLater: "A room-by-room check-in you both sign.",
                moveInDone: "Check-in signed by you both.",
                energyLookedUp: "Energy rating {{cls}} · looked up",
                energyTyped: "Energy rating {{cls}} · typed by you",
            },
            places: {
                title: "Your places",
                readiness: "Ready to let: {{place}}",
                filmed: "Filmed",
                noMedia: "Not filmed yet",
                film: "Film it",
                energy: "Energy rating {{cls}}",
                fromAdeme: "Looked up from ADEME",
                typed: "Typed by you",
                noEnergy: "No energy rating yet",
                addEnergy: "Add it",
                published: "Published",
                notPublished: "Not published yet",
                publish: "Publish",
                edit: "Edit the listing",
                status: {
                    active: "Live",
                    draft: "Draft",
                    rented: "Let",
                    inactive: "Archived",
                },
            },
            count: {
                photoOne: "1 photo",
                photoMany: "{{count}} photos",
                videoOne: "1 video",
                videoMany: "{{count}} videos",
            },
            another: {
                title: "Another place to let?",
                body: "Listing is free.",
                action: "List it",
            },
            error: {
                title: "Your places did not load.",
                body: "Check your connection and try again.",
                retry: "Try again",
            },
        },
        applicants: {
            metaTitle: "Applicants",
            title: "People who",
            accent: "applied.",
            subtitle: "You see results, never their papers.",
            back: "Back to home",
            waiting: "Waiting for your answer",
            answered: "Answered",
            readAgain: "Read the application again, or write to them",
            appliedFor: "Applied for {{place}} on {{date}}",
            anApplicant: "An applicant",
            aPlace: "your place",
            message: "Their message",
            about: "About them",
            checked: "What we checked",
            noChecks: "No checks shared yet.",
            checks: {
                identity: "Identity checked",
                identityHow: "Photo ID read, with a live selfie",
                income: "Income checked against the rent",
                incomeHow: "{{band}}, measured on the rent they entered",
                incomeNoBand: "Income checked",
                incomeNoBandHow: "Read from their income documents",
                incomeLowerRent: "Checked for a lower rent than this place’s",
                funds: "Savings or funding checked against the rent",
                fundsSponsor: "{{band}}, from a sponsor",
                loan: "Student loan approved",
                loanHow: "Not yet paid out. The lender can still change or cancel it",
                situation: {
                    student: "Student status checked",
                    studentHow: "Read from a school document. It does not show income",
                    self_employed: "Business registration checked",
                    self_employedHow: "Read from a registration document. It does not show income",
                },
                visale: "Visale certificate checked",
                visaleHow: "Before you both sign, approve the guarantee in your account on visale.fr: the certificate alone doesn't cover the rent.",
                guaranteeSignBy: "Lease to sign by {{date}}.",
                guaranteeRent: {
                    yes: "It covers this rent.",
                    no: "This rent is above its limit.",
                    check: "Its limit depends on the town: check this rent on visale.fr.",
                },
                guarantee: "Guarantee certificate checked",
                papers: "Guarantor's papers checked",
                guarantorIncome: {
                    yes: "Income at least 3 times this rent.",
                    no: "Income below 3 times this rent.",
                    unknown: "Income not compared with this rent.",
                },
                papersRead: "Papers read on {{date}}, then deleted.",
                papersHow: "The guarantor still has to sign a guarantee with the lease.",
                band: {
                    ge30: "3 times the rent or more",
                    ge25: "2.5 times the rent or more",
                    ge20: "2 times the rent or more",
                    lt20: "Less than 2 times the rent",
                },
                fundsBand: {
                    m12: "Enough for 12 months of rent or more",
                    m6: "Enough for 6 to 11 months of rent",
                    m3: "Enough for 3 to 5 months of rent",
                    lt3: "Less than 3 months of rent",
                },
            },
            accept: "Accept",
            decline: "Not this time",
            confirmDecline: "Tell {{name}} no?",
            confirmDeclineBody: "We will let them know.",
            confirmDeclineYes: "Yes, not this time",
            keep: "Keep it open",
            ask: "Ask a question first",
            askLabel: "Your question to {{name}}",
            askPlaceholder: "For example: when would you like to move in?",
            send: "Send",
            cancel: "Cancel",
            sent: "Sent. Their answer will arrive in Messages.",
            alreadyTalking: "You already have a conversation with them.",
            openMessages: "Open Messages",
            saidYes: "You said",
            saidYesAccent: "yes.",
            saidYesBody: "We have told {{name}}. Next, the lease: it fills itself in from your listing.",
            buildLease: "Build the lease",
            seeLeases: "See your leases",
            noted: "Noted.",
            notedBody: "We will let {{name}} know. Nothing more for you to do.",
            status: {
                approved: "You said yes",
                lease_created: "Lease started",
                rejected: "You said no",
                withdrawn: "They withdrew",
                closed: "Home let or removed",
            },
            emptyTitle: "No applications yet.",
            emptyBody: "When a student applies to one of your places, they appear here with what we checked.",
            errorTitle: "Applications did not load.",
            errorBody: "Check your connection and try again.",
            retry: "Try again",
            actionError: "That did not go through. Try again.",
            sendError: "Your question was not sent. Try again.",
            verifyTitle: "Check your identity to read applications.",
            verifyBody: "Applicants share their checks only with landlords who have checked their own identity.",
            verifyAction: "Check my identity",
            loading: "Loading applications",
        },
        analytics: {
            title: "Your places in",
            accent: "numbers.",
            subtitle: "Counted from your listings, applications and messages.",
            live: "Live listings",
            liveDetail: "Out of {{total}} places",
            waiting: "Applications waiting",
            waitingAction: "Read and answer",
            recent: "Applications received",
            recentDetail: "Since {{date}}",
            opens: "Listing pages opened",
            opensDetail: "Counted each time someone other than you opens one of your listings.",
            unread: "Conversations with unread messages",
            unreadAction: "Open Messages",
            errorTitle: "Your numbers did not load.",
            errorBody: "Check your connection and try again.",
            retry: "Try again",
            loading: "Loading your numbers",
        },
        facilitation: {
            title: "Facilitation Panel",
            subtitle: "Preserve evidence and redirect parties to official mediation.",
            neutralNotice: "Roomivo is a neutral facilitator. No verdicts.",
            allClear: "All clear",
            noDisputes: "No active disputes to facilitate.",
            reviewDetails: "Review Details",
            backToList: "Back to List",
            evidence: "Evidence",
            inventoryDiff: "Inventory Diff",
            lateFiling: "Late Filing",
            reporter: "Reporter",
            accused: "Accused",
            reporterEvidence: "Reporter Evidence",
            counterResponse: "Counter-Response",
            noResponse: "No response submitted yet.",
            conditionComparison: "Condition Comparison",
            item: "Item",
            before: "Before",
            after: "After",
            status: "Status",
            observations: "Observations (Internal/Neutral)",
            updateStatus: "Update Status",
            mediationLink: "Mediation Link (Redirect)",
            updateObservations: "Update Observations",
            finalizeClose: "Finalize & Close",
            geoVerification: "Geo-Verification",
            distanceFromProperty: "{{distance}}m from property",
            alurCheck: "Loi ALUR Check",
            alurNotice: "Deductions for normal wear & tear are prohibited. Landlords have 2 months max to return deposit if discrepancies exist.",
            filters: {
                all: "All",
                open: "Open",
                awaiting: "Awaiting",
                review: "Review",
                closed: "Closed"
            },
            categories: {
                damage: "Damage",
                unpaid_rent: "Unpaid Rent",
                appliance: "Appliance",
                cleaning: "Cleaning",
                shared: "Shared Space",
                other: "Other"
            },
            moveIn: "MOVE-IN",
            moveOut: "MOVE-OUT",
            distance: "Distance",
            verified: "Checked",
            unverified: "Not checked"
        },
        guide: {
            back: "Back",
            resourceCenter: "Resource Center",
            title: "Guides & Tips",
            subtitle: "Discover our articles to help with your real estate project.",
            tenant: {
                title: "Tenant's Guide",
                description: "Understanding the application, guarantors, and lease."
            },
            landlord: {
                title: "Landlord's Guide",
                description: "What Roomivo helps you do, step by step.",
                steps: {
                    film: { title: "1. Film the home", body: "Scan the QR code from your listing with your phone and take photos and one video, room by room. Each photo records where it was taken." },
                    energy: { title: "2. Energy rating (DPE)", body: "Enter the class from your energy diagnostic. Roomivo flags a home rated G: since 1 January 2025 it cannot be let under a new lease." },
                    deposit: { title: "3. Deposit limit", body: "The law caps the deposit on the rent excluding charges: one month for an unfurnished home, two months for a furnished one, none for a bail mobilité. The listing form applies this cap." },
                    applicants: { title: "4. Checked applicants", body: "Applicants can check their identity and income on Roomivo. With each application you see the result of each check and its level of confidence." },
                    lease: { title: "5. Lease from the official model", body: "Generate the lease from the official model (Décret n° 2015-587) with its mandatory annexes. Roomivo does not write custom clauses." },
                    esign: { title: "6. Electronic signature", body: "You and the tenant sign the lease online. Once both have signed, each of you can download the proof of signature." }
                }
            }
        },
        properties: {
            filters: { all: "All", draft: "Drafts", active: "Live", archived: "Archived", rented: "Let", inactive: "Archived" },
            addProperty: "Add a property",
            description: "Manage your listings and track how they perform.",
            edit: {
                acceptedTenants: "Accepted tenant profiles",
                backToProperty: "Back to property",
                loading: "Loading property…",
                mediaSection: {
                    addMedia: "Add photos",
                    count: "{{count}} files uploaded",
                    manageMedia: "Manage photos",
                    noMedia: "No photos yet",
                    title: "Photos & videos",
                },
                notFound: "Property not found",
                saveButton: "Save changes",
                saveFailed: "The property could not be updated",
                saveSuccess: "Property updated",
                saving: "Saving…",
                title: "Edit property",
                unauthorized: "You don't have permission to edit this property.",
            },
            emptyDescription: "Add your first property to start receiving applications.",
            emptyTitle: "No properties yet",
            errorLoading: "Your properties could not be loaded",
            listingsCount: "{{count}} listings",
            yourProperties: "Your properties",
            new: {
                title: "Create a listing",
                stepStatus: "Step {{current}} of 8: {{status}}",
                initializing: "Let's get started",
                exit: "×",
                wizard: {
                    identity: "Identity",
                    location: "Location",
                    specs: "Specs",
                    capacity: "Capacity",
                    pricing: "Pricing",
                    features: "Amenities",
                    narrative: "Narrative",
                    review: "Review"
                },
                error: {
                    mandatoryDpe: "DPE Rating is mandatory in France.",
                    invalidPrice: "Please enter a valid monthly rent."
                },
                types: {
                    apartment: "Apartment",
                    house: "House",
                    colocation: "Shared Flat",
                    studio: "Studio",
                    room: "Private Room",
                },
                steps: {
                    capacity: {
                        missingCapacity: "Please set the accommodation capacity.",
                    },
                    location: {
                        missingAddress: "Please fill in the address, city and postal code.",
                    },
                    identity: {
                        missingTitle: "Please give your listing a title before continuing.",
                        label: "01 // Identity",
                        titlePlaceholder: "Listing title (e.g., Haussmann Luxury Suite)",
                    },
                    geolocation: {
                        label: "02 // Location",
                        city: "City",
                        zip: "Zip",
                        enrichButton: "Verify transit & nearby places",
                        enriching: "Loading nearby data...",
                        enrichSuccess: "Location geocoded successfully!",
                        enrichNoCoords: "Could not determine GPS coordinates.",
                        enrichNoPois: "Location saved, but nearby transit and points of interest could not be fetched right now. You can retry.",
                        enrichRetry: "Refresh nearby transit & POIs",
                        enrichError: "Location enrichment failed.",
                    },
                    details: {
                        missingDetails: "Please complete the property details (size, bedrooms).",
                        missingDpeRating: "Please select a DPE class.",
                        missingDpeValues: "Please enter the exact DPE and GES values.",
                        label: "03 // Details",
                        bedrooms: "Bedrooms",
                        bathrooms: "Bathrooms",
                        surface: "Surface Area (m²)",
                        floorNumber: "Floor Level",
                        groundFloor: "Ground Floor (RDC)",
                        energyProtocol: "Energy Performance Certificate (DPE)",
                        energyRatingTitle: "Energy performance (DPE)",
                        gesLabel: "Greenhouse gas emissions (GES)",
                    },
                    pricing: {
                        leaseDuration: "Lease duration (months)",
                        missingJustification: "A written justification is required for a rent supplement.",
                        missingRent: "Please enter the monthly rent.",
                        monthlyRent: "Monthly Rent",
                        chargesLabel: "Charges",
                        allInclusive: "All-Inclusive",
                        complianceLabel: "Compliance",
                        cafEligible: "CAF Eligible",
                        rentControlTitle: "Loi ELAN Rent Control",
                        rentControlToggle: "Enable Rent Control",
                        rentControlToggleDesc: "Toggle if this property is in a rent-controlled zone (e.g. Paris, Lyon, Lille, Bordeaux...)",
                        loyerReferenceLabel: "Reference Rent (€/m²)",
                        loyerReferenceMajoreLabel: "Majorated Reference Rent (€/m²)",
                        complementLoyerLabel: "Rent Supplement (€)",
                        complementLoyerJustificationLabel: "Rent Supplement Justification",
                        complementLoyerJustificationPlaceholder: "Explain why this supplement is justified (e.g. view of Eiffel Tower, private terrace...)",
                        naturalRisksTitle: "Loi ALUR Compliance",
                        naturalRisksLabel: "Natural and Technological Risks (ERP)",
                        naturalRisksDesc: "I self-certify that the Natural & Technological Risks (ERP) report will be provided to the tenant.",
                        rentControlWarning: "Warning: The monthly base rent per sqm (€{{rentPerSqm}}/m²) exceeds the maximum majorated reference rent (€{{maxRentPerSqm}}/m²). A rent supplement is required.",
                        depositWarningUnfurnished: "Warning: the security deposit cannot exceed 1 month of rent excluding charges for an unfurnished home.",
                        depositWarningFurnished: "Warning: the security deposit cannot exceed 2 months of rent excluding charges for a furnished home.",
                        decencyWarning: "Warning: The habitable surface is below the legal decency standard of 9m² per occupant."
                    },
                    narrative: {
                        missingDescription: "Please write or generate a description.",
                        label: "07 // Description",
                        descriptionEnPlaceholder: "Describe the property and what it's like to live there, in English...",
                        descriptionFrPlaceholder: "Describe the property and what it's like to live there, in French...",
                        aiSuggest: "AI Suggest",
                        aiSuggestLanguage: "Generation Language",
                        englishTab: "English",
                        frenchTab: "French",
                        aiSuggestSuccess: "AI description generated successfully!",
                        aiSuggestAddressWarning: "For a localized description, please enter the address in Step 2 first."
                    },
                    review: {
                        title: "Review & publish",
                        asset: "Property",
                        location: "Location",
                        pricing: "Pricing",
                        perMonth: "mo",
                        commitButton: "Create listing",
                        initializing: "Creating...",
                        declaration: "I declare that all the information provided in this listing is accurate and true to the best of my knowledge. I understand that providing false information may result in legal consequences.",
                        declarationRequired: "You must accept the declaration before submitting."
                    },
                    success: {
                        title: "Draft Created",
                        description: "Your listing is saved as a draft. Finish by adding photos from your phone.",
                        forcePublish: "Publish listing",
                        synchronizing: "Publishing...",
                        mediaRequired: "Photos or videos are required before publishing — at least one per room.",
                        scanPrompt: "Scan the QR code with your phone to capture photos and videos",
                        gpsTrust: "Photos taken with your phone through this QR code record where they were taken. A photo taken at the address shows a location mark on the listing.",
                        published: "Your listing is now live.",
                        publishFailed: "Publishing failed. Please try again.",
                        return: "Back to dashboard"
                    }
                },
                navigation: {
                    back: "Back",
                    next: "Continue"
                },
                sidebar: {
                    title: "Listing tips",
                    description: "Listings with a detailed description and a precise address are easier for students to judge.",
                    optimizationRank: "Listing quality",
                    rankValue: "Excellent",
                    networkReach: "Visibility",
                    reachValue: "Nationwide"
                }
            }
        },
        auth: {
            password: {
                rules: {
                    label: "Password rules",
                    length: "8 characters or more",
                    letters: "A capital and a small letter",
                    digit: "A number",
                    symbol: "One symbol from the list",
                    met: "Done:",
                    unmet: "To do:",
                    symbols: "Symbols that count: {{symbols}}. A hyphen or an underscore does not."
                },
                errors: {
                    tooShort: "Your password needs at least 8 characters.",
                    tooLong: "Your password can have at most 128 characters.",
                    upper: "Your password needs a capital letter.",
                    lower: "Your password needs a small letter.",
                    digit: "Your password needs a number.",
                    symbol: "Your password needs one of these symbols: ! @ # $ % ^ & * ( ) , . ? \" : { } | < >",
                    generic: "Your password does not meet the rules."
                }
            },
            apiErrors: {
                emailTaken: "An account already uses this email. Sign in instead, or reset your password.",
                badCredentials: "That email and password do not match.",
                badPassword: "That password is not right.",
                inactive: "This account is switched off. Write to us if you think this is a mistake.",
                tooMany: "Too many tries. Wait a few minutes, then try again.",
                verifyFirst: "Confirm your email first: open the link we sent you.",
                resetLink: "This reset link has expired or was already used. Ask for a new one.",
                verifyLink: "This confirmation link has expired or was already used.",
                alreadyVerified: "This email is already confirmed.",
                googleUnavailable: "Google sign-in is not available right now. Use your email instead.",
                googleRetry: "Google sign-in did not go through. Try again.",
                linkExpired: "This link has expired or was already used.",
                emailInvalid: "Enter a valid email address.",
                nameInvalid: "Your name cannot contain the signs < or >.",
                phoneInvalid: "Enter a shorter phone number.",
                checkFields: "Some details look wrong. Check the form and try again.",
                network: "We can't reach Roomivo right now. Check your connection and try again.",
                server: "Something went wrong on our side. Try again in a moment."
            },
            shell: {
                home: "Roomivo, home page",
                orEmail: "or with your email"
            },
            logoutAction: "Log out",
            google_signin: "Sign in with Google",
            common: {
                showPassword: "Show password",
                hidePassword: "Hide password"
            },
            modal: {
                secure: "Roomivo Secure",
                close: "Close authentication modal"
            },
            layout: {
                trustBadge: {
                    security: "Encrypted Connection",
                    verified: "Checked Profiles",
                    privacy: "Privacy Protected"
                }
            },
            forgotEmail: {
                sentAccent: "inbox.",
                sentLead: "Check your",
                accent: "email.",
                lead: "Find your",
                title: "Find your email",
                subtitle: "Find your email address",
                desc: "Enter your registered full name and phone number and we'll send a reminder to the matching email address.",
                fullName: "Full name",
                phone: "Phone number",
                submit: "Send reminder",
                successTitle: "Check your inbox",
                successDesc: "If an account matches the details you provided, we've sent a reminder to its email address.",
                errors: {
                    required: "Enter both your full name and your phone number.",
                    default: "Something went wrong. Please try again."
                }
            },
            logout: {
                accent: "out.",
                lead: "Signing you",
                title: "Signing you out",
                subtitle: "Closing your session on this device...",
                success: "Logged out successfully"
            },
            verifyEmail: {
                failedHint: "Sign in and ask for a new confirmation email from your account.",
                failedAccent: "did not work.",
                failedLead: "This link",
                doneAccent: "confirmed.",
                doneLead: "Email",
                checkingAccent: "your link.",
                checkingLead: "Checking",
                errorSub: "We couldn't activate your account",
                successSub: "Your account is now active",
                verifyingSub: "Checking your link…",
                title: "Email Verification",
                verifying: "Verifying your email...",
                success: "Success!",
                redirecting: "Taking you on in a moment.",
                failed: "Verification Failed",
                goToLogin: "Go to sign in",
                createNewAccount: "Create New Account",
                errors: {
                    noToken: "This link is missing its code. Open the link from the email again.",
                    default: "Failed to verify email. The link may have expired."
                }
            },
            forgotPassword: {
                spamHint: "Nothing after a few minutes? Look in your spam folder, then try again.",
                sentAccent: "inbox.",
                sentLead: "Check your",
                accent: "password?",
                lead: "Forgot your",
                title: "Reset your password",
                subtitle: "Enter your email address and we'll send you a link to reset your password.",
                emailLabel: "Email",
                submit: "Send reset link",
                sending: "Sending...",
                backToSignIn: "Back to sign in",
                successTitle: "Check your email",
                successDesc: "If an account exists for {{email}}, we've sent password reset instructions.",
                errors: {
                    default: "Failed to send reset email. Please try again."
                }
            },
            verifyEmailChange: {
                toProfile: "Go to my profile",
                doneAccent: "updated.",
                doneLead: "Email",
                verifying: "Verifying...",
                verifyingDesc: "Verifying your new email address...",
                missingToken: "Verification token is missing. Please check your email link.",
                successTitle: "Email Updated",
                successDesc: "Your email address has been successfully updated!",
                redirecting: "Redirecting you to your profile...",
                failedTitle: "Verification Failed",
                failedDesc: "Failed to verify email change. The link may have expired.",
                returnToSettings: "Return to settings"
            },
            error: {
                accent: "went wrong.",
                lead: "Something",
                title: "Something went wrong",
                description: "An unexpected error occurred. Please try again or return to the login page.",
                retry: "Try again",
                backToLogin: "Back to sign in",
                details: "Error details"
            },
            resetPassword: {
                badLinkAccent: "does not work.",
                badLinkLead: "This link",
                doneAccent: "changed.",
                doneLead: "Password",
                accent: "password.",
                lead: "Choose a new",
                title: "Set new password",
                subtitle: "Enter your new password below",
                newPasswordLabel: "New password",
                confirmPasswordLabel: "Confirm password",
                submit: "Save my new password",
                resetting: "Saving...",
                successTitle: "Password Reset Successful!",
                successDesc: "Your password is changed. Taking you to sign in.",
                signInNow: "Sign in now",
                requirements: "Must be 8+ characters with uppercase, lowercase, and number",
                requestNew: "Request new reset link",
                errors: {
                    invalidLink: "Invalid reset link. Please request a new password reset.",
                    match: "Passwords do not match",
                    length: "Password must be at least 8 characters long",
                    uppercase: "Password must contain at least one uppercase letter",
                    lowercase: "Password must contain at least one lowercase letter",
                    number: "Password must contain at least one number",
                    special: "Password must contain at least one special character",
                    default: "Failed to reset password. The link may be expired."
                }
            },
            login: {
                forgotWhichEmail: "I don't remember which email I used",
                newHere: "New here?",
                forgotIt: "Forgot it?",
                titleAccent: "back.",
                titleLead: "Welcome",
                createOne: "Create one here",
                emailLabel: "Email address",
                or: "or",
                passwordLabel: "Password",
                sub: "You'll land right where you left off.",
                title: "Welcome back",
                subtitle: "Access your account",
                email: "Email",
                password: "Password",
                forgotPassword: "Forgot password?",
                forgotEmail: "Forgot email?",
                submit: "Sign in securely",
                loading: "Signing in...",
                signingIn: "Signing in...",
                noAccount: "Don't have an account?",
                signUp: "Create one now",
                createAccount: "Create an account",
                connectingGoogle: "Connecting to Google...",
                divider: "or continue with",
                signIn: "Sign in",
                error: {
                    required: "All fields are required",
                    google: "Google sign-in did not return a credential. Please try again.",
                    googleFail: "Google sign-in failed. Please try again.",
                    googleScript: "Could not load Google Sign-In. Please use email login.",
                    loginFail: "Login failed. Please try again.",
                    passwordRequired: "Please enter your password"
                }
            },
            register: {
                marketingOptIn: "Send me the odd bit of news. Optional.",
                privacyLink: "how my data is used",
                termsMiddle: "and I have read",
                termsLink: "Terms",
                termsBefore: "I accept the",
                emailField: "Email",
                landlordSub: "Listing is free. Film it once, then hear from students.",
                agencyLink: "Managing places for clients? Sign up as an agency",
                agencyChosen: "Agency account",
                agencyUndo: "Not an agency?",
                agencyAccent: "places seen.",
                agencySub: "For agencies letting places on behalf of their owners. Listing is free.",
                landlordAccent: "place seen.",
                landlordLead: "Let's get your",
                tenantSub: "One account for the whole way: rooms, your papers, the lease.",
                tenantAccent: "real home.",
                tenantLead: "Let's find your",
                roleLabel: "Who is this account for?",
                alreadyHaveAccount: "Already have an account?",
                confirmPasswordLabel: "Confirm password",
                continue: "Continue",
                emailLabel: "Email address",
                givenNames: "Given names",
                surname: "Surname",
                nameHint: "Exactly as on your passport or ID card.",
                surnameHint: "Leave this empty only if your ID shows a single name.",
                gdpr: "I accept the Terms of Use and the privacy policy (GDPR).",
                marketing: "Send me occasional updates on the rental market and French rental law.",
                passwordLabel: "Password",
                phoneLabel: "Phone number",
                step: "Step",
                titles: {
                    step1: "Who are you?",
                    step2: "Your details",
                    step3: "Secure your account",
                },
                title: "Create your account",
                subtitle: "Join the platform",
                hasAccount: "Already have an account?",
                signIn: "Sign in",
                fullName: "Full Name",
                phone: "Phone Number",
                optional: "(optional)",
                phoneDesc: "Used to recover your account if you forget your email",
                email: "Email address",
                password: "Password",
                confirmPassword: "Confirm Password",
                passwordHint: "At least 8 characters",
                passwordStrength: {
                    secure: "Secure password ",
                    criteria: "/5 criteria"
                },
                match: {
                    error: "Passwords do not match",
                    success: " Match"
                },
                accept: "I accept the",
                privacy: "Privacy Policy",
                and: "and",
                terms: "Terms of Service",
                consent: {
                    gdpr: "I accept the Privacy Policy and Terms",
                    error: "You must accept the Privacy Policy",
                    marketing: "Receive offers and news (optional)"
                },
                signingUp: "Creating your account...",
                signUp: "Create account",
                submit: "Create my account",
                loading: "Creating account...",
                connectingGoogle: "Creating account with Google...",
                divider: "or continue with",
                role: {
                    label: "I am a",
                    question: "I am a",
                    tenant: "Tenant",
                    tenantDesc: "I am looking for a home",
                    landlord: "Landlord",
                    landlordDesc: "I am renting a property",
                    manager: "Property Manager",
                    managerDesc: "I manage properties"
                },
                strength: {
                    info: "At least 8 characters, with an uppercase letter, a number and a symbol",
                    label: "Security Strength",
                    weak: "Weak",
                    medium: "Secure",
                    strong: "Very strong"
                },
                error: {
                    terms: "Accept the Terms to create your account.",
                    passwordRules: "Your password does not meet every rule yet. Check the list under it.",
                    nameRequired: "Fill in your given names.",
                    emailInvalid: "Please enter a valid email address",
                    required: "Name and email are required",
                    privacy: "You must accept the Privacy Policy to create an account",
                    mismatch: "Passwords do not match",
                    security: "Password does not meet security requirements",
                    fail: "We could not create your account. Please try again."
                }
            }
        },
        profileHub: {
            empty: "No preferences set yet.",
            setNow: "Set them now",
            account: "Account settings",
            notifications: "Notifications",
            privacy: "Privacy and your data",
            location: "Location",
            maxBudget: "Max budget",
            urgency: "Urgency",
            onMap: "Chosen on the map",
            any: "Not set",
        },
        profile: {
            preferences: {
                title: "Rental preferences",
            },
            title: "My Profile",
            back: "Back",
            accountSettings: "Account Settings",
            notifications: "Notifications",
            privacy: "Privacy (GDPR)",
            logout: "Logout"
        },
        property: {
            amenitiesTitle: "Amenities & features",
            rooms: {
                title: "Rooms",
                status: {
                    available: "Available",
                    occupied: "Occupied",
                },
            },
            landlord: {
                archiveConfirm: "Archive this property?",
                deleteConfirm: "Delete this property? This cannot be undone.",
                portfolio: "Property management",
            },
            locationTitle: "Location",
            locationApproximate: "The map shows the area only. You see the exact address once the landlord accepts you.",
            videoDownloadHint: "Filmed by the owner",
            criteria: {
                title: "Landlord criteria",
                whatLandlordRequires: "What this landlord requires",
                minLeaseDuration: "Minimum lease duration",
                flexible: "Flexible",
                months: "{{count}} months",
                guarantorRequired: "Guarantor required",
                guarantorIncomeMultiple: "Income must be at least {{multiple}}x rent",
                acceptedTenantTypes: "Accepted tenant types",
                howToProve: "How you prove it",
                identityMedium: "Identity checked via Roomivo — MEDIUM assurance (OCR + selfie liveness), FR and INTL rails both supported.",
                solvencyMedium: "Solvency checked via avis d'imposition 2D-Doc (FR) or funds-coverage rail (INTL) — both MEDIUM.",
                guarantorMedium: "Guarantor certificates (Visale/Garantme) checked — MEDIUM.",
            },
            neighborhoodMap: {
                loading: "Loading map…",
                searchPlaceholder: "Search an address to calculate…",
                walking: "Walking",
                cycling: "Cycling",
                driving: "Driving",
                transit: "Public transport",
                calculating: "Calculating…",
                searchError: "Could not compute a route to this address.",
                nearestStop: "Nearest stop: {{stop}}",
                stopsListed: "The nearby stops are listed above. Distances appear once the landlord accepts you.",
                noStopsFound: "No nearby stops on file for this property.",
            },
            media: {
                noMedia: "No photos yet",
                gpsVerified: "Taken on site",
            },
            share: {
                copied: "Link copied to clipboard",
            },
            success: {
                archive: "Property archived",
                unarchive: "Property restored",
            },
            wishlist: {
                added: "Saved to favourites",
                error: "Favourites could not be updated",
                removed: "Removed from favourites",
            },
            create: {
                title: "Add New Property",
                subtitle: "Setup your listing in a few simple steps.",
                back: "Back to properties",
                dpe: {
                    decenceTitle: 'Energy decency notice',
                    decenceG: 'A class G dwelling cannot be leased as a primary residence (new or renewed lease) under the loi Climat. You may still publish this listing with its class shown.',
                    decenceAck: 'I understand this dwelling cannot be leased as a primary residence in its current energy class.',
                    selfDeclared: 'Declared — not verified against ADEME',
                    publishAckRequired: "This property's verified energy class requires acknowledgment before it can be published. Please review the energy rating.",
                },
                steps: {
                    basic: "Basic Information",
                    location: "Location",
                    details: "Property Details",
                    layout: "Room Layout",
                    pricing: "Pricing & Terms",
                    features: "Features & Amenities",
                    review: "Final Review"
                },
                basic: {
                    title: "Basic Information",
                    propertyTitle: "Property Title",
                    propertyTitlePlaceholder: "ex: Charming 1-bedroom in Paris center",
                    propertyType: "Property Type",
                    description: "Property Description",
                    descriptionPlaceholder: "Describe the highlights of your property...",
                    type: "Type"
                },
                location: {
                    title: "Property Location",
                    address: "Street Address",
                    addressPlaceholder: "Start typing your address...",
                    addressLine2: "Building, Floor, Suite",
                    addressLine2Placeholder: "Optional",
                    city: "City",
                    postalCode: "Postal Code",
                    autoDetect: "Automatic Detection",
                    autoDetectDesc: "Use AI to detect nearby transport and landmarks from your address.",
                    autoDetectBtn: "Detect Surroundings",
                    detecting: "Detecting...",
                    found: "{{count}} transport links found",
                    foundLandmarks: "{{count}} landmarks found"
                },
                details: {
                    dpeValue: "DPE value (kWh/m²/year)",
                    gesValue: "GES value (kg CO₂/m²/year)",
                    title: "Property Details",
                    bedrooms: "Bedrooms",
                    bathrooms: "Bathrooms",
                    size: "Living Area (m²)",
                    floor: "Floor Number",
                    furnished: "Furnished Property",
                    energyRatingTitle: "Energy Performance (DPE)",
                    energyRatingDesc: "French law requires displaying energy efficiency for all listings.",
                    dpeLabel: "Energy Rating (DPE)",
                    gesLabel: "GHG Emission (GES)",
                    dpePlaceholder: "Select rating",
                    surfaceType: "Surface Measurement Type",
                    loiCarrezDesc: "Official measurement required for condominiums.",
                    constructionYear: "Year of Construction"
                },
                layout: {
                    title: "Room Layout & Capacity",
                    globalTitle: "General Information",
                    capacity: "Total Occupancy",
                    pieces: "Total Rooms (Pièces)",
                    livingRoom: "Living Room Size (m²)",
                    kitchen: "Kitchen Type",
                    commonAreas: "Common Areas",
                    bedroomTitle: "Bedroom {{number}}",
                    bedroomDetails: "Bed details & Surface",
                    bedroomDesc: "Room Description",
                    surface: "Surface (m²)",
                    roomCapacity: "Occupancy",
                    bedding: "Bed Type",
                    roomDescLabel: "Notes (Optional)",
                    roomDescPlaceholder: "ex: View on the garden, built-in closet...",
                    decencyNotice: "Roomivo enforces French decency standards (min 9m² per occupant).",
                    colocationToggle: "Renting room-by-room (colocation)?",
                    roomRent: "Rent (€/month)",
                    roomDecencyWarning: "A room rented individually must be at least 9m² (decency standard).",
                    amenities: "Room Amenities",
                    amenityPlaceholder: "Add amenity..."
                },
                pricing: {
                    flexibleDuration: "Flexible / open-ended",
                    leaseDuration: "Lease duration",
                    title: "Rent & Charges",
                    monthlyRent: "Monthly Base Rent",
                    charges: "Monthly Charges",
                    chargesDesc: "Maintenance, water, etc.",
                    availableFrom: "Available From",
                    deposit: "Security Deposit",
                    ccFull: "Rent CC",
                    hcFull: "Rent HC",
                    ccDesc: "Charges Included",
                    hcDesc: "Excluding Charges",
                    cafEligible: "CAF Eligible",
                    cafEligibleDesc: "This property is eligible for housing assistance (APL/CAF).",
                    typeLabel: "Rent Type",
                    chargesPlaceholder: "ex: 100",
                    depositLimit: "Maximum: 1 month of rent excluding charges (unfurnished) or 2 months (furnished). No deposit for a bail mobilité.",
                    included: "Included",
                    preset1mHC: "1 month excluding charges (€{{amount}})",
                    preset2mHC: "2 months excluding charges (€{{amount}})",
                    depositWarning: "French law limits security deposit based on furnishing status.",
                    guarantor: {
                        title: "Guarantor Information",
                        typesLabel: "Accepted Guarantors",
                        elanNotice: "ELAN Law Compliant",
                        incomeMultipleLabel: "Required income multiple (x rent)"
                    },
                    rentControl: {
                        title: "Rent Control",
                        desc: "This property is in a rent-controlled zone.",
                        link: "Check local regulations"
                    }
                },
                features: {
                    title: "Amenities & Surroundings",
                    amenities: "General Amenities",
                    customAmenities: "Custom Amenities",
                    addAmenity: "Add Amenity",
                    transport: "Nearby Transport",
                    landmarks: "Surroundings & Landmarks"
                },
                review: {
                    title: "Final Review"
                },
                media: {
                    draftSaved: "Draft Saved!",
                    uploadDesc: "Scan the QR code below with your phone to capture and upload media for this property.",
                    roomProgress: "Room Media Progress",
                    fileCount: "{{count}} files",
                    publishedTitle: "Property Published!",
                    publishedDesc: "Your property is now live and visible to tenants.",
                    filesUploaded: "{{count}} files uploaded",
                    readyToPublish: "Ready to publish!",
                    roomsMissing: "{{count}} rooms missing media",
                    noMedia: "No media uploaded yet",
                    qrInstructions: "Please use the QR code to upload photos for all rooms.",
                    checkStatus: "Check Status",
                    publishing: "Publishing...",
                    publishBtn: "Publish Property",
                    viewBtn: "View Property",
                    backToProperties: "Back to Properties",
                    uploadAllToPublish: "Please upload media for all rooms to publish"
                },
                errors: {
                    dpeGBan: "Class G properties can no longer be offered for rent since January 2025 (loi Climat).",
                    createFailed: "Failed to create property. Please check the form and try again.",
                    publishFailed: "Failed to publish. Make sure all rooms have at least 1 photo or video."
                },
                validation: {
                    required: "Please fill in all required fields",
                    enrichSuccess: "Location data enriched successfully!",
                    enrichFail: "Could not enrich location data automatically"
                },
                status: {
                    creating: "Creating your listing..."
                },
                btn: "Create Property"
            },
            error: {
                notFound: "Property not found",
                deleteSuccess: "Property deleted successfully",
                deleteFail: "Failed to delete property",
                publishSuccess: "Property published successfully!",
                publishFail: "Failed to publish property"
            },
            actions: {
                publishNow: "Publish listing",
                archive: "Archive",
                preview: "Preview",
                unarchive: "Unarchive",
                back: "Back to listings",
                edit: "Edit Property",
                publishing: "Publishing...",
                publish: "Publish Listing",
                delete: "Delete Property",
                deleteConfirm: "Are you sure you want to delete this property? This action cannot be undone.",
                apply: "Apply to Rent",
                message: "Message Landlord"
            },
            status: {
                verified: "Property papers checked",
                published: "Published",
                draft: "Draft",
                available: "Available From",
                notPublishedNotice: "This property is currently a draft and is not visible to tenants.",
                stats: "Listing Statistics",
                views: "Total Views",
                listed: "Listed On",
                publishedAt: "Published On"
            },
            apply: {
                title: "Apply for this Property",
                desc: "Send an application to the landlord. Make sure your profile and dossier are complete for better chances.",
                placeholder: "Tell the landlord about yourself and why you're interested...",
                cancel: "Cancel",
                send: "Send Application",
                sending: "Sending...",
                success: "Application sent successfully!",
                error: "Failed to send application"
            },
            detailsTitle: "Property Details",
            bedrooms: "Bedrooms",
            bathrooms: "Bathrooms",
            size: "Size",
            floor: "Floor",
            furnished: "Furnished",
            yes: "Yes",
            no: "No",
            energyTitle: "Energy Performance",
            utilitiesTitle: "Utilities & Services",
            includedInRent: "Included in Rent",
            utilities: {
                wifi: "High-speed WiFi",
                elec: "Elec",
                gas: "Gas",
                water: "Water",
                includedDesc: "Utilities listed above are included in the monthly rent.",
                notIncludedDesc: "No utilities are included in the monthly rent."
            },
            amenities: "Amenities",
            layout: "Property Layout",
            bedroom: "Bedroom",
            persons: "{{count}} Persons",
            person: "{{count}} Person",
            bed: "Bed",
            location: "Location",
            transport: "Public Transport",
            landmarks: "Nearby Landmarks",
            price: {
                investment: "Investment",
                perMonth: "per month",
                total: "Total",
                deposit: "Security Deposit",
                charges: "Charges",
                included: "Included",
                excluded: "Excluded"
            },
            guarantor: {
                title: "Guarantor",
                required: "Required",
                notRequired: "Not Required",
                visale: "Visale",
                garantme: "Garantme",
                physical: "Physical Person",
                organisation: "Organisation"
            },
            amenity_labels: {
                elevator: "Elevator",
                balcony: "Balcony",
                parking: "Parking",
                garden: "Garden",
                terrace: "Terrace",
                cellar: "Cellar",
                pool: "Pool",
                gym: "Gym",
                security: "Security",
                cupboard: "Cupboard",
                chair: "Chair",
                desk: "Desk",
                private_bathroom: "Private Bathroom",
                air_conditioning: "Air Conditioning",
                wardrobe: "Wardrobe",
                bookshelf: "Bookshelf",
                tv: "TV",
                mini_fridge: "Mini Fridge",
                mirror: "Mirror",
                curtains: "Curtains",
                blinds: "Blinds",
                lamp: "Lamp",
                nightstand: "Nightstand",
                socket_near_bed: "Socket near bed",
                ethernet_port: "Ethernet port",
                window: "Window",
                skylight: "Skylight"
            },
            bedding: {
                single: "Single Bed",
                double: "Double Bed",
                queen: "Queen Size",
                king: "King Size",
                bunk_bed: "Bunk Bed",
                sofa_bed: "Sofa Bed",
                none: "None"
            },
            type: {
                apartment: "Apartment",
                house: "House",
                studio: "Studio",
                room: "Room"
            },
            energy: {
                rating: {
                    A: "(Very efficient)",
                    B: "(Efficient)",
                    C: "(Moderate)",
                    D: "(Standard)",
                    E: "(Inefficient)",
                    F: "(High consumption)",
                    G: "(Very high consumption)"
                }
            },
            surface: {
                loi_carrez: "Loi Carrez",
                standard: "Standard"
            },
            pricing: {
                cafEligible: "CAF eligible",
                ccDesc: "Charges Included",
                ccFull: "Rent CC",
                chargesPlaceholder: "ex: 100",
                depositLimit: "Maximum: 1 month of rent excluding charges (unfurnished) or 2 months (furnished). No deposit for a bail mobilité.",
                depositWarning: "French law limits security deposits based on furnishing status.",
                guarantor: {
                    elanNotice: "ELAN Law compliant",
                    title: "Guarantor Information",
                    typesLabel: "Accepted Guarantors"
                },
                hcDesc: "Charges Excluded",
                hcFull: "Rent HC",
                maxLabel: "Maximum",
                rentControl: {
                    desc: "This property is in a rent control zone.",
                    link: "Check local regulations",
                    title: "Rent Control"
                },
                typeLabel: "Rent Type"
            },
            available: "Available",
            chargesIncluded: "CC",
            chargesExcluded: "HC",
            plusCharges: "+{{amount}}€ charges",
            beds: "{{count}} beds",
            colocOk: "Coloc OK",
            guarantorReq: "Guarantor Req.",
            noGuarantor: "No Guarantor",
            loginToView: "Log in to View Details"
        },
        "dossier": {
                "hub": {
                    "title": "My Trust Dossier",
                    "subtitle": "Your checked rental passport",
                    "desc": "Compile your checked credentials into a secure, shareable proof.",
                    "compileBtn": "Generate My Dossier",
                    "compiling": "Compiling...",
                    "shareTitle": "Share with Landlords",
                    "shareDesc": "Generate a secure, expiring link to your dossier. You stay in control of who sees it.",
                    "generateLinkBtn": "Create Share Link",
                    "generating": "Creating...",
                    "copyLinkBtn": "Copy Link",
                    "copied": "Copied!",
                    "empty": "You haven't generated a dossier yet.",
                    "viewBtn": "View PDF",
                    "shareSuccess": "Link copied to clipboard",
                    "shareError": "Failed to generate share link"
                },
                "viewer": {
                    "title": "Trust Dossier",
                    "desc": "This document sums up the checks Roomivo ran. It shows results only, never the papers behind them.",
                    "expired": "This link has expired.",
                    "notFound": "Dossier not found or you do not have permission.",
                    "downloadBtn": "Download PDF"
                },
                "category": {
                        "identity": "Identity",
                        "address": "Address",
                        "status": "Status",
                        "income": "Income",
                        "guarantor": "Guarantor (If applicable)"
                },
                "item": {
                        "identity": "ID Document (ID Card, Passport)",
                        "proof_of_address": "Proof of Address (< 3 months)",
                        "student_card": "Student Card / Enrollment Certificate",
                        "employer_certificate": "Employer Certificate / Contract",
                        "pays_slip": "Last 3 Pay Slips",
                        "scholarship_proof": "Scholarship Notice",
                        "tax_notice": "Latest Tax Notice",
                        "guarantor_identity": "Guarantor ID Document",
                        "guarantor_proof_address": "Guarantor Proof of Address",
                        "guarantor_activity": "Guarantor Employment Proof",
                        "guarantor_income": "Guarantor Income Proof (> 3x rent)"
                },
                "doc_types": {
                    "identity": "National Identity Card / Passport",
                    "proof_of_address": "Proof of Address (Rent receipt, Utility bill)",
                    "student_card": "Student Card / School Certificate",
                    "employer_certificate": "Employer Certificate",
                    "pays_slip": "Last 3 Payslips",
                    "scholarship_proof": "Scholarship Certificate",
                    "tax_notice": "Latest Tax Notice (Avis d'imposition)",
                    "kbis": "K-bis (Extract of Company Registration)",
                    "accounting_balance": "Accounting Balance / Attestation from Accountant",
                    "pension_proof": "Pension Certificate",
                    "activity_proof": "Proof of Professional Activity",
                    "income_proof": "Proof of Income",
                    "visale_certificate": "Visale Guarantee Certificate",
                    "garantme_certificate": "GarantMe Guarantee Certificate",
                    "guarantor_identity": "Guarantor: Identity Document",
                    "guarantor_proof_address": "Guarantor: Proof of Address",
                    "guarantor_activity": "Guarantor: Proof of Professional Activity",
                    "guarantor_income": "Guarantor: Proof of Income",
                    "taxe_fonciere": "Property Tax Notice (Taxe Foncière)",
                    "rib": "Bank Details (RIB)",
                    "carte_pro": "Professional Card (Carte Pro)",
                    "financial_guarantee": "Financial Guarantee Certificate"
                },
                "error": {
                        "loading": "Error loading documents",
                        "upload": "Upload failed"
                },
                "success": {
                        "upload": "Document added!"
                },
                "loading": "Loading dossier...",
                "title": "My Rental Application File",
                "subtitle": "Compliant with housing regulations. A complete file puts the odds on your side.",
                "status": {
                        "received": "Received",
                        "missing": "Missing"
                },
                "action": {
                        "uploading": "Uploading...",
                        "add": "Add"
                },
                "prohibited": {
                        "title": "Prohibited Documents (Never submit):",
                        "item1": "Social Security Card",
                        "item2": "Bank Account Statements",
                        "item3": "Direct Debit Authorization (before lease signing)",
                        "item4": "Medical Records / Criminal Record",
                        "item5": "Reservation Check"
                }
        },
        "cameraCapture": {
                "accessDenied": "Camera access denied. Please allow camera access to verify your identity.",
                "title": "Capture Identity Document",
                "liveCaptureTitle": "Live Document Capture",
                "liveCaptureDesc": "For security, we require a live photo of your ID document.",
                "liveCaptureTip": "Position your document clearly and ensure all text is readable.",
                "openCamera": "Open Camera",
                "cancel": "Cancel",
                "captureButton": "Capture Photo",
                "frameTip": "Tip: Ensure your document is well-lit and all corners are visible within the blue frame."
        },
        "conversation": {
            noSubject: "Conversation",
                "notFound": "Conversation not found",
                "archiveButton": "Archive",
                "landlord": "Landlord",
                "tenant": "Tenant",
                "viewProperty": "View Property →",
                "downloadLease": "Download Lease",
                "writeMessage": "Write a message...",
                "archivedNotice": "This conversation is archived"
        },
        "lease": {
            benefits: "Social / family benefits",
            pension: "Pension statement",
            payslip: "Last 3 payslips",
            bank_statement: "Last 3 bank statements",
            professional_card: "Professional card / proof of identity",
                "meuble": {
                        "name": "Furnished Lease",
                        "desc": "Standard lease for furnished property",
                        "duration": "1 year (renewable)",
                        "tenantNotice": "1 month",
                        "landlordNotice": "3 months",
                        "depositInfo": "2 months max"
                },
                "vide": {
                        "name": "Unfurnished Lease",
                        "desc": "Lease for unfurnished property",
                        "duration": "3 years (renewable)",
                        "tenantNotice": "3 months",
                        "landlordNotice": "6 months",
                        "depositInfo": "1 month max"
                },
                "mobilite": {
                        "name": "Mobility Lease",
                        "desc": "Short term (students, interns, relocation)",
                        "duration": "1-10 months (non-renewable)",
                        "tenantNotice": "1 month",
                        "landlordNotice": "Not applicable",
                        "depositInfo": "Forbidden"
                },
                "etudiant": {
                        "name": "Student Lease",
                        "desc": "Specific for students",
                        "duration": "9 months (non-renewable)",
                        "tenantNotice": "1 month",
                        "landlordNotice": "Not applicable",
                        "depositInfo": "2 months max"
                },
                "error": {
                        "missingFields": "Please fill all required fields",
                        "generationFailed": "Error generating lease",
                        "applicationInvalid": "Application is not valid or approved.",
                        "onlyApprovedCandidates": "Only approved candidates can be transitioned to a lease.",
                        "back": "Back to Applications",
                        "setupTitle": "Lease Setup",
                        "startDatePast": "Effective date cannot be in the past.",
                        "rentPositive": "Rent must be greater than 0.",
                        "chargesNegative": "Charges cannot be negative.",
                        "depositUnfurnished": "Unfurnished lease: the deposit is capped at one month's rent excluding charges.",
                        "depositFurnished": "Furnished lease: the deposit is capped at two months' rent excluding charges.",
                        "depositMobilite": "A bail mobilité cannot include a security deposit.",
                        "durationMobilite": "A bail mobilité lasts between 1 and 10 months."
                },
                "title": "Generate a Lease",
                "leaseType": "Lease Type",
                "duration": "Duration",
                "deposit": "Deposit",
                "tenantNotice": "Tenant Notice",
                "landlordNotice": "Landlord Notice",
                "mobiliteDuration": "Duration (1-10 months)",
                "tenantEmail": "Tenant Email",
                "startDate": "Lease Start Date",
                "financialConditions": "Financial Conditions",
                "monthlyRent": "Monthly Rent",
                "charges": "Charges",
                "securityDeposit": "Security Deposit",
                "generating": "Generating...",
                "generateButton": "Generate Lease Contract",
                "success": "Lease generated!",
                "saved": "Lease saved!",
                "successDesc": "The contract includes all required clauses: notice periods, end of lease conditions, security deposit, obligations of both parties, inventory, and termination clause.",
                "downloadPdf": "Download PDF",
                "preview": "Preview Lease",
                "propertySummary": "Property Summary",
                "address": "Address",
                "alurCompliance": "IRL Index: Loi ALUR Compliance Active",
                "contractPreview": "Lease Contract Preview",
                "clickPreview": "Click Preview to generate the contract",
                "alurNote": "The document will strictly conform to the French ALUR legislation.",
                "steps": {
                        "configuration": "Configuration",
                        "financials": "Financials",
                        "review": "Review"
                },
                "wizard": {
                        "title": "New Lease Creation",
                        "subtitle": "Legally compliant contracts generated instantly",
                        "generalInfo": "General Info",
                        "assetSelection": "Asset Selection",
                        "chooseProperty": "-- Choose Property --",
                        "approvedCandidate": "Approved Candidate",
                        "selectPropertyFirst": "-- Select property first --",
                        "noApprovedCandidates": "No approved candidates",
                        "selectTenant": "-- Select tenant --",
                        "protocolType": "Protocol Type",
                        "effectiveDate": "Effective Date",
                        "duration": "Duration (Months)",
                        "nextStage": "Next Stage",
                        "financialTerms": "Financial Terms",
                        "netRent": "Net Rent (€)",
                        "charges": "Charges (€)",
                        "deposit": "Deposit (€)",
                        "guarantorProtocol": "Guarantor Protocol",
                        "guarantorFullName": "Guarantor Full Name",
                        "guarantorNote": "Optional: Leave blank if no guarantor required.",
                        "lessorSignature": "Lessor Signature",
                        "signatureSubtitle": "Digital validation of lease document authenticity",
                        "clearSignature": "Clear Signature",
                        "goBack": "Go Back",
                        "generateProtocol": "Generate Protocol",
                        "processing": "Processing...",
                        "previewTitle": "Protocol Preview",
                        "modify": "Modify",
                        "print": "Print",
                        "finalize": "Finalize Protocol"
                }
        },
        "docs": {
                "student_id": "Student ID / Enrollment Certificate",
                "internship_contract": "Internship Agreement",
                "scholarship": "Scholarship Notice",
                "caf": "Housing Aid Simulation (CAF/MSA)",
                "kbis": "Kbis Extract (less than 3 months)",
                "tax_return": "Latest Tax Return",
                "accounting": "Latest Accounting Balance",
                "benefits": "Social / Family Benefits",
                "pension": "Pension Proof",
                "payslip": "Last 3 Payslips",
                "bank_statement": "Last 3 Bank Statements",
                "professional_card": "Professional Card / Identity Certificate",
                "contract": "Employment Contract / Certificate",
                "passport": "Passport",
                "id_card": "National ID Card",
                "residence_permit": "Residence Permit",
                "drivers_license": "Driver's License",
                "visale": "Visale Guarantee Certificate",
                "garantme": "Garantme Certificate",
                "bank_funds": "Blocked Bank Funds Certificate",
                "employer_cert": "Employer Certificate / Job Promise",
                "foreign_tax": "Foreign Tax Return",
                "property_deed": "Property Deed (Titre de propriété)",
                "property_tax_notice": "Property Tax Notice (Taxe foncière)",
                "company_kbis": "Company Kbis (Professional Landlord)",
                "management_mandate": "Management Mandate (for Agencies)"
        },
        report: {
            link: "Report this listing",
            title: "Report a listing",
            listing: "Listing",
            missingListing: "No listing selected. Open the listing and use “Report this listing”.",
            reasonLabel: "What is wrong?",
            reasons: {
                discrimination: "Discrimination",
                scam: "Scam or fraud",
                misleading: "Misleading listing",
                unsafe_housing: "Unsafe or substandard housing",
                other_illegal: "Other illegal content",
            },
            hints: {
                discrimination: "Refuses or favours people because of their origin, nationality, sex, religion, disability or another ground the law protects.",
                scam: "For example a fake landlord asking for a deposit before any visit.",
                misleading: "Photos, price or description that do not match the home.",
                unsafe_housing: "For example a home that does not meet the legal standard of decent housing.",
                other_illegal: "Anything else you believe breaks the law.",
            },
            explanationLabel: "Explain why this listing is illegal or breaks the rules",
            explanationHint: "Quote the words or describe what you saw. At least 20 characters.",
            nameLabel: "Your name",
            emailLabel: "Your email",
            goodFaith: "I believe the information in this report is accurate and complete.",
            howItWorks: "A person reads every report; no automated tool decides. We email you a receipt now and the decision later. We do not tell the owner who reported the listing.",
            privacyNote: "Your name and email are used only to send you the receipt and the decision, and are erased once the decision is sent.",
            submit: "Send the report",
            sending: "Sending…",
            doneTitle: "Report sent",
            doneBody: "Thank you. A receipt is on its way to your inbox. Reference: {{ref}}",
            backToListing: "Back to the listing",
            errors: {
                notFound: "This listing is not published, so it cannot be reported here. Write to contact@roomivo.eu instead.",
                tooMany: "Too many reports from this connection. Try again in an hour, or write to contact@roomivo.eu.",
                invalid: "Check the form: choose a reason, explain in at least 20 characters, give your name and a valid email, and tick the box.",
                generic: "The report could not be sent. Try again, or write to contact@roomivo.eu.",
            },
        },
        reportsAdmin: {
            title: "Reports",
            empty: "No reports.",
            forbidden: "Admins only.",
            loadError: "The reports could not be loaded.",
            status: {
                received: "To review",
                upheld: "Upheld",
                rejected: "Rejected",
                reversed: "Reversed",
            },
            receivedOn: "Received {{date}}",
            decidedOn: "Decided {{date}}",
            reporter: "Reporter",
            reporterErased: "Erased after the decision",
            openListing: "Open the listing",
            decisionReason: "Reason sent to the reporter and the owner (at least 20 characters)",
            ground: "Ground",
            groundIllegal: "Illegal content",
            groundTerms: "Breaks the terms of use",
            uphold: "Uphold: take the listing down",
            reject: "Reject: keep the listing",
            reverse: "Reverse after the owner contests",
            saved: "Decision saved; the emails have been sent.",
            saveError: "The decision could not be saved.",
        },
        questionBox: {
            title: "Ask about this home",
            placeholder: "Type your question, for example: is there a dishwasher?",
            matchedTitle: "Already answered by the owner",
            notCovered: "Not what you wanted to know? Ask the owner.",
            ask: "Ask the owner",
            sending: "Sending…",
            privacy: "Your question goes to the owner privately. The reply arrives in your inbox.",
            sent: "Sent to the owner.",
            openConversation: "Open the conversation",
            whoMayRent: "You don't need to ask this. A landlord may not refuse anyone because of their origin, nationality, religion, sex, family situation, disability, age or any other ground protected by French law. Ask about the home itself instead, for example stairs or a lift. If you are refused for one of these reasons, report the listing.",
            errors: {
                tooMany: "You have sent five questions about this home today. The owner's replies will arrive in your inbox.",
                failed: "The question could not be sent. Try again.",
            },
        },
        walkthrough: {
            spaces: {
                kitchen: "Kitchen",
                bathroom: "Bathroom",
                living: "Living area",
                home: "Whole home",
                bedroom: "Bedroom",
                bedroomNumbered: "Bedroom {{n}}",
            },
            items: {
                hob: "Hob",
                oven: "Oven",
                microwave: "Microwave",
                fridge_freezer: "Fridge with a freezer or a freezer compartment (-6 °C or colder)",
                plates_glasses: "Plates, glasses and cutlery",
                pans_utensils: "Pans and utensils",
                dishwasher: "Dishwasher",
                bed_bedding: "Bed with a duvet or blanket",
                curtains_shutters: "Curtains, blinds or shutters",
                desk: "Desk",
                wardrobe: "Wardrobe",
                table_chairs: "Table and chairs",
                sofa: "Sofa",
                tv: "TV",
                shower_bath: "Shower or bath",
                washing_machine: "Washing machine",
                internet: "Internet",
                lights: "Lights in every room",
                storage_shelves: "Storage shelves",
                cleaning_equipment: "Cleaning equipment",
            },
            states: {
                working: "Works",
                not_working: "Not working",
                absent: "Not here",
                present: "Here",
            },
            yes: "Yes",
            no: "No",
            progress: "{{done}} of {{total}} answered",
            panel: {
                title: "Good to know",
                source: "Last updated by the owner on {{date}}",
                line: "{{item}}: {{state}}",
            },
            flatmates: {
                title: "Who lives here",
                countQuestion: "How many flatmates live here?",
                occupationQuestion: "They are",
                smokingQuestion: "Smoking in the home?",
                petsQuestion: "Pets in the home?",
                countZero: "No flatmates",
                countOne: "1 flatmate",
                count: "{{count}} flatmates",
                occupation: {
                    students: "Students",
                    working: "Working",
                    both: "Students and working people",
                },
                smokingYes: "Smoking in the home",
                smokingNo: "No smoking in the home",
                petsYes: "Pets in the home",
                petsNo: "No pets in the home",
            },
            capture: {
                title: "Quick answers",
                body: "Students often ask the same questions about a home. Answer once here, room by room, and the listing will show your answers.",
                open: "Answer the questions",
                pick: "Pick a space. Leave a line empty if it does not apply.",
                save: "Save",
                saved: "Answers saved",
                savedOffline: "Saved on this phone. It will be sent as soon as the connection allows.",
                cannotStore: "Could not send, and this phone cannot keep answers. Please try again when the connection is back.",
                notAccepted: "These answers were not accepted. Please answer again: {{spaces}}",
                waiting: "Answers waiting to be sent: {{count}}",
                sendNow: "Send now",
                linkExpired: "Answers kept on this phone were not sent: {{count}}. Please enter them again from a new link or on your listing's edit page.",
                saveError: "Could not save. Please try again.",
                back: "Back",
                backToPhotos: "Back to photos",
            },
            legal: {
                literie: "Bedding (a duvet or blanket)",
                occultation_chambres: "Curtains, blinds or shutters in the bedrooms",
                plaques_cuisson: "Hob",
                four_ou_micro_ondes: "Oven or microwave",
                refrigerateur_congelateur: "Fridge with a freezer or a freezer compartment (-6 °C or colder)",
                vaisselle: "Plates, glasses and cutlery",
                ustensiles_cuisine: "Pans and utensils",
                table_et_sieges: "Table and chairs",
                etageres_rangement: "Storage shelves",
                luminaires: "Lights",
                materiel_entretien: "Cleaning equipment",
            },
            furnished: {
                public: "Offered furnished by the owner, who marked these required items as missing or not working: {{items}}. Until they are there, the home is not listed as furnished.",
                ownerMissing: "Your listing is not shown as furnished. This was decided automatically from your own answers: you marked {{items}} as missing or not working (terms of use, section 4). Update your answers once they are there, or offer the home unfurnished (the deposit limit is then one month's rent). Disagree? Contact us from the Help page.",
                ownerUnanswered: "A furnished home must have eleven kinds of items. Not answered yet: {{items}}. Answer them so students know what is there.",
                ownerAction: "Update the answers",
                publicUnanswered: "The owner has not yet said whether these items, required in a furnished home, are there: {{items}}.",
                publicNoneAnswered: "The owner has not yet answered the questions about the furniture a furnished home must have.",
            },
            editor: {
                title: "Quick answers for students",
                hint: "Students often ask the same questions about a home. Answer once and the listing will show your answers. Leave a line empty if it does not apply.",
            },
        },
        search: {
            detail: {
                matrix: {
                    surface: "Living area",
                    bedrooms: "Bedrooms",
                    bathrooms: "Bathrooms",
                    floor: "Floor",
                },
            },
            discovery: "Marketplace Discovery",
            subtitle: "Find your next home",
            welcome_user: "Your Next Home, {{name}}",
            resultsNone: "No listings found.",
            resultsOne: "1 listing found.",
            resultsCount: "{{count}} listings found.",
            smart: {
                bedrooms: "Bedrooms: {{count}}+",
                bathrooms: "Bathrooms: {{count}}+",
                budget: "Up to €{{amount}}",
                from: "From {{month}}",
                months: "Stay of {{count}}+ months",
                remove: "Remove filter",
                retry: "Try again"
            },
            loadMore: "Discover More Listings",
            sort: {
                label: "Sort by",
                newest: "Newest",
                priceAsc: "Price: Low to High",
                priceDesc: "Price: High to Low",
                sizeDesc: "Largest Surface"
            },
            filters: {
                furnishedStated: "Furnished (as stated by the owner)",
                location: "Location",
                locationPlaceholder: "Where would you like to live?",
                budget: "Budget",
                budgetCharges: "charges included",
                noLimit: "No limit",
                furnished: "Furnished",
                colocation: "Colocation",
                caf: "CAF Eligible",
                searchButton: "Search",
                resetExploration: "Reset Exploration",
                clearAll: "Clear filters",
                highMatch: "High Match",
                verified: "Checked",
                allTypes: "All Types",
                wishlist: "Wishlist"
            },
            property: {
                mo: "/ Month",
                furnished: "Premium Furnished",
                viewDetails: "Explore"
            },
            status: {
                loading: "Initializing Discovery...",
                error: "Impossible to load listings.",
                noResults: "No listings found",
                noResultsDesc: "No listing fits these filters. Change or clear them to see more."
            }
        },
        legal: {
            nav: {
                label: "Legal pages",
                privacy: "Privacy",
                terms: "Terms of use",
                cgv: "Terms of sale",
                cookies: "Cookies",
                gdpr: "Your GDPR rights",
                notice: "Legal notice",
            },
            terms: {
                title: 'Terms of Use',
                subtitle: 'Conditions Générales d\'Utilisation (CGU)',
                description: 'By using Roomivo, you agree to these terms.',
                sections: {
                    service: {
                        title: '1. Service Description',
                        content: 'Roomivo is a technology platform where landlords publish listings and tenants apply. It provides tools to check identity and income documents, generate a lease from the official model and sign it electronically. Roomivo is not a real estate agency and does not act on behalf of either party.'
                    },
                    obligations: {
                        title: '2. User Obligations',
                        content: 'Users must provide accurate information. Forgery or deceptive documents result in immediate account termination. You are responsible for account security.'
                    },
                    fraud: {
                        title: '3. Fraud Prevention',
                        content: 'Identity and income checks are automated: a program reads the document you submit and gives a result with its level of confidence. Submitting a forged document, or one that belongs to someone else, is prohibited; the account is closed and the facts may be reported to the authorities.'
                    },
                    listings: {
                        title: '4. Listings and Owners\' Statements',
                        content: "Listings, including the answers about the home (furniture, appliances, who lives there), are the owner's own statements: Roomivo does not check them. The furnished label reflects the owner's answers, not an inspection. Roomivo applies this rule automatically: a listing is shown as furnished only while its owner has not marked as missing or not working any item that French law requires in a furnished home (Décret n° 2015-981); otherwise it remains published, without that label, and the owner is told why. Listings must not refuse or favour anyone because of their origin, nationality, sex, religion, disability or any other ground protected by article 225-1 of the French Criminal Code. Anyone can report a listing with the “Report this listing” link on it. A person reads every report; a listing found illegal or contrary to these terms is taken down, and its owner is told why and how to contest the decision. To contest any decision, including the furnished label, write to contact@roomivo.eu."
                    },
                    liability: {
                        title: '5. Limitation of Liability',
                        content: 'Rental decisions rest solely with the parties involved. Roomivo is not liable for transaction outcomes or user disputes.'
                    }
                },
                lastUpdated: 'Last updated: October 2026'
            },
            privacy: {
                title: "Privacy Policy",
                subtitle: "Personal data",
                description: "What Roomivo collects about you, why, who receives it, how long it is kept, and your rights.",
                lastUpdated: "Last updated: December 2026",
                sections: {
                    controller: {
                        title: "1. Who is responsible",
                        content: "The controller of your personal data is Roomivo Technologies Private Limited, a company incorporated in India (CIN U58200PY2026PTC009828), whose details are in the legal notice. Its founders run the service from France. For any question about your data, write to contact@roomivo.eu. Roomivo has not appointed a data protection officer.",
                    },
                    data: {
                        title: "2. What we collect",
                        content: "Account: your email address, your name, your phone number if you give it, your password (stored only as a hash) or your Google sign-in identifier, your role and your settings.\n\nListings: the address, the description, photos and videos, the answers about the home and, when the home is filmed with the phone capture page, where each photo was taken.\n\nChecks you choose to run: the identity document and the selfie you submit (comparing your face with the document uses biometric data), tax notices, payslips or bank statements, guarantor documents and, for owners, documents about the property.\n\nUse of the service: applications, messages, visit bookings, leases and their signatures, inventories and disputes.\n\nTechnical: your IP address, used to limit abuse, and error reports when something breaks.",
                    },
                    purposes: {
                        title: "3. Why, and on what legal basis",
                        content: "To run your account, publish listings, send applications and messages, book visits and sign leases: the contract between you and Roomivo (GDPR art. 6(1)(b)).\n\nTo run the checks you ask for and show their result: the same contract. Comparing your face with your identity document is done only with your explicit consent (art. 9(2)(a)), which you can withdraw at any time; withdrawing does not affect checks already made.\n\nTo prevent fraud and abuse, keep the service secure and fix errors: our legitimate interest (art. 6(1)(f)).\n\nTo handle reports of illegal content and answer the authorities: our legal obligations (art. 6(1)(c)), including those of the EU Digital Services Act.\n\nWe do not sell your data and do not use it for advertising.",
                    },
                    recipients: {
                        title: "4. Who receives it",
                        content: "The other party sees what you share with them: a landlord sees the applications sent to them and the results of the applicant's checks; an applicant sees the listing.\n\nService providers process data for us, only on our instructions: Render (application hosting, Frankfurt), Upstash (temporary cache, EU), Cloudflare R2 (file storage), Google (document analysis with Gemini, and Google sign-in if you use it), Resend (emails), Sentry (error reports) and OpenRouteService (travel times, from the listing's location only).",
                    },
                    transfers: {
                        title: "5. Transfers outside the EU",
                        content: "Several of these providers are companies based in the United States, and Google may process documents outside the EU. These transfers rely on the European Commission's adequacy decision for the EU-US Data Privacy Framework when the provider is certified under it, or otherwise on the Commission's standard contractual clauses.",
                    },
                    retention: {
                        title: "6. How long we keep it",
                        content: "Identity document and selfie: deleted as soon as the check ends. If a check is interrupted before it ends, the file is deleted automatically within two hours.\n\nTax notices, payslips and bank statements sent for a solvency check: read, not stored; only the result is kept.\n\nCheck results: while your account is open. A shareable proof expires on the date shown on it (30 days by default).\n\nGuarantor papers: read, not stored. What we read is kept encrypted until all the papers are in, for 30 days at most. After that we keep only the guarantor's monthly income, encrypted, until you remove the guarantor or your account.\n\nDocuments you add to your rental file: until you delete them or your account.\n\nListings, photos, applications, messages, visits and leases: while your account is open. Applications that were rejected or withdrawn are deleted 30 days after their last change.\n\nReports of illegal content: the reporter's name and email are erased once the decision has been sent; the report itself is kept.\n\nWhen you delete your account, we erase your profile, your documents and your check results. What you sent to someone else (messages, applications, signed leases) stays with them, no longer linked to your name.",
                    },
                    automated: {
                        title: "7. Automated checks",
                        content: "Identity and solvency checks are automated: a program reads the document and gives a result with its level of confidence. The furnished label is also applied automatically from the owner's answers. Roomivo takes no decision about your rental; the landlord decides. You can ask for a person to look at any automated result by writing to contact@roomivo.eu.",
                    },
                    rights: {
                        title: "8. Your rights",
                        content: "You can access your data, correct it, delete it, receive a copy, restrict or object to its use, and withdraw a consent at any time. Most of this is available from your account settings; otherwise write to contact@roomivo.eu. We answer within one month.\n\nIf you think we have not respected your rights, you can complain to the CNIL (Commission nationale de l'informatique et des libertés), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, www.cnil.fr.",
                    },
                    security: {
                        title: "9. Security",
                        content: "Connections are encrypted (TLS). Identity, employment, income, ownership and guarantor data are encrypted in the database.",
                    },
                },
            },
            notice: {
                title: 'Legal Notice',
                subtitle: 'Administrative Compliance',
                editor: {
                    title: 'Site Editor',
                    company: 'Roomivo Technologies Private Limited',
                    form: 'Private company limited by shares, incorporated in India (Companies Act 2013)',
                    capital: 'CIN U58200PY2026PTC009828 (Registrar of Companies, India). No French SIRET.',
                    hq: 'Contact: contact@roomivo.eu',
                    note: 'Roomivo is run by its founders, student-entrepreneurs under the SNEE (Statut National Étudiant-Entrepreneur), incubated by Audencia Pôle Entrepreneuriat and PÉPITE Pays de la Loire (French Ministry of Higher Education).',
                    labels: {
                        company: 'Publisher',
                        form: 'Legal Status',
                        capital: 'Registration',
                        hq: 'Contact',
                        director: "Publication director",
                        address: "Registered office",
                        phone: "Phone"
                    }
                },
                contactPoints: {
                    title: "Contact points (Digital Services Act)",
                    content: "Authorities of the EU Member States, the European Commission and the European Board for Digital Services can reach Roomivo at contact@roomivo.eu (article 11 of Regulation (EU) 2022/2065). Users can write to the same address (article 12). We answer in French or English. To report an illegal listing, use “Report this listing” on the listing page.",
                },
                infrastructure: {
                    title: 'Infrastructure',
                    frontend: {
                        title: 'Hosting Provider',
                        company: 'Render Services, Inc.',
                        address: '525 Brannan Street, Suite 300, San Francisco, CA 94107, USA'
                    },
                    backend: {
                        title: 'Data Region',
                        company: 'EU compute & cache — Frankfurt, Germany (Render, Upstash EU)',
                        address: 'Application servers (Render) and the temporary cache (Upstash) run in Frankfurt, Germany. Files are stored with Cloudflare R2. Document analysis uses Google, which may process data outside the EU. Details are in the privacy notice.'
                    }
                }
            },
            gdpr: {
                badge: "Your data, your rights",
                rights: {
                    access: {
                        content: "Download a machine-readable archive of all personal data and verification proofs linked to your account.",
                        title: "Access & portability",
                    },
                    forgotten: {
                        content: "Permanent deletion of your account and files. Legal retention duties may apply temporarily for active leases.",
                        title: "Right to erasure",
                    },
                    rectification: {
                        content: "Correct inaccurate information at any time. Changing documents may trigger a re-verification.",
                        title: "Rectification",
                    },
                },
                sections: {
                    contact: {
                        content: "Most rights can be exercised directly from your dashboard. For any other request, contact us at the address below.",
                        title: "Exercise your rights",
                    },
                    fundamental: {
                        title: "Your fundamental rights",
                    },
                },
                subtitle: "Your account data is hosted in the EU. Document analysis uses Google Gemini as a data processor — we keep only the verification result, never your documents.",
                title: 'GDPR Rights'
            }
        },
        globalFooter: {
            gdpr: "GDPR rights",
            help: "Help and support",
            rights: "All rights reserved.",
            status: "System Operational"
        },

        disputes: {
            back: "Back to incidents",
            title: "Incident Reports",
            subtitle: "Track and manage your property disputes",
            desc: "Log property issues",
            report: "Report Incident",
            reportToast: "Select a lease from your dashboard to report an incident",
            noReports: "No reports found",
            noReportsDesc: "You haven't filed any incident reports yet. These reports help protect your deposit by creating a timestamped record of issues.",
            evidence: "Evidence",
            responseReceived: "Response received",
            platformRoleTitle: "Platform Role",
            platformRoleDesc: "Roomivo acts as a neutral facilitator to collect and preserve timestamped evidence. We do not adjudicate disputes or render binding verdicts. For free help, you can turn to a conciliateur de justice or to the commission départementale de conciliation (CDC) in your département.",
            status: {
                open: "Open",
                awaiting_response: "Awaiting Response",
                under_review: "Under Review",
                closed: "Closed"
            },
            detail: {
                takePhoto: "Take photo",
                back: "Back",
                claimed: "claimed",
                description: "Description",
                reporterEvidence: "Reporter Evidence",
                addPhoto: "Add Photo",
                saveEvidence: "Save Evidence",
                accusedResponseTitle: "Accused Party Response",
                accusedResponsePrompt: "You have been named as the accused party. Use this section to provide your side of the story and any counter-evidence.",
                accusedResponsePlaceholder: "Explain what happened from your perspective...",
                submitResponse: "Submit My Response",
                submittedOn: "Submitted {{date}}",
                currentStatus: "Current Status",
                facilitationTitle: "Roomivo Facilitation",
                facilitationDesc: "Our admin team is monitoring this incident to ensure all evidence is collected correctly. We act as a neutral party to preserve the record.",
                recommendedAction: "Recommended Action",
                proceedMediation: "Proceed to Mediation",
                mediationPlatform: "External mediation or conciliation service",
                legalDisclaimerTitle: "Legal Disclaimer",
                legalDisclaimerDesc: "Roomivo facilitates evidence collection and inventory comparison. The platform does not adjudicate disputes or render binding verdicts. Under the law of 6 July 1989 (art. 22), the landlord has one month after the keys are handed back to return the deposit, or two months if the move-out inventory differs from the move-in one. Deductions for normal wear and tear are prohibited.",
                steps: {
                    open: { label: "Report Filed", desc: "Timestamped and preserved" },
                    awaiting_response: { label: "Other Party Notified", desc: "Awaiting counter-evidence" },
                    under_review: { label: "Facilitation", desc: "Admin reviewing both sides" },
                    closed: { label: "Closed", desc: "Process completed" }
                }
            },
            incident: {
                messages: {
                    success: "Incident reported",
                },
                title: "Report an Incident",
                desc: "Provide details about the issue to notify your landlord and our facilitation team.",
                lease: "Select Lease",
                noLease: "You do not have any active leases to report an incident on.",
                selectLease: "Select your lease",
                category: "Category",
                selectCategory: "Select a category",
                categories: {
                    damage: "Property Damage",
                    appliance: "Appliance Failure",
                    appliance_failure: "Appliance Failure",
                    cleaning: "Cleaning / Hygiene",
                    shared: "Shared Space Issue",
                    shared_liability: "Shared Space Issue",
                    other: "Other"
                },
                titleLabel: "Issue Title",
                titlePlaceholder: "Brief description (e.g. Broken Heater)",
                description: "Detailed Description",
                descPlaceholder: "Explain what happened in detail...",
                evidence: "Visual Evidence (Photos/Videos)",
                uploading: "Uploading evidence...",
                submitting: "Submitting...",
                submitBtn: "Submit Incident Report",
                success: "Incident reported successfully",
                error: "Failed to report incident",
                step1: "1. Select Category",
                step2: "2. Provide Incident Details",
                step3: "3. Photo Evidence",
                form: {
                    title: "Issue Title",
                    desc: "Detailed Description"
                },
                dutyTitle: "Report early, stay covered",
                dutyDesc: "As a tenant, you answer for damage that happens during your tenancy (law of 6 July 1989, art. 7). Reporting a problem quickly, with dated photos, protects your deposit and stops the damage from getting worse."
            },
            messages: {
                loadError: "Failed to load your disputes",
                loadDetailError: "Failed to load dispute details",
                addEvidenceSuccess: "Evidence added successfully",
                addEvidenceError: "Failed to add evidence",
                responseSuccess: "Response submitted",
                responseError: "Failed to submit response",
                uploading: "Uploading...",
                submitting: "Submitting..."
            }
        },
        applications: {
            perMonth: "month",
            processing: "Processing...",
            myApplications: "My Applications",
            receivedApplications: "Received Applications",
            noApplications: "No Applications",
            noApplicationsDesc: "Your journey hasn't started yet.",
            browseProperties: "Browse Properties",
            newSearch: "New Search",
            submittedOn: "Submitted on {{date}}",
            viewProperty: "View Property",
            status: {
                all: "All",
                pending: "Pending",
                reviewing: "Reviewing",
                approved: "Approved",
                rejected: "Rejected",
                withdrawn: "Withdrawn",
                lease_created: "Lease Created"
            },
            withdraw: "Withdraw Application",
            withdrawConfirm: "Are you sure you want to withdraw this application? This action cannot be undone.",
            withdrawSuccess: "Application withdrawn successfully",
            trustScore: "Trust Score",
            verified: "Checked",
            unverified: "Not checked",
            employment: "Employment",
            identity: "Identity",
            resources: "Resources",
            approve: "Approve",
            reject: "Reject",
            approveConfirm: "Are you sure you want to approve this application? All other applications for this property will be automatically rejected.",
            rejectConfirm: "Are you sure you want to reject this application?",
            approveSuccess: "Application approved successfully",
            rejectSuccess: "Application rejected successfully",
            createLease: "Create Lease",
            filters: "Filters",
            all: "All",
            coverLetter: "Cover Letter",
            tenantDossier: "Tenant Dossier",
            viewDossier: "View Dossier"
        },

        settings: {
            title: "Settings",
            subtitle: "Manage your digital identity and security preferences.",
            tabs: {
                profile: "Profile",
                notifications: "Notifications",
                privacy: "Privacy",
                preferences: "Preferences"
            },
            account: {
                errors: {
                    passwordChange: "The password could not be changed",
                },
                profileDetails: "Profile Details",
                avatarFormat: "Avatar Format",
                avatarDesc: "Allowed: JPG, PNG, WEBP. Max size: 2MB.",
                bio: "Bio",
                saveChanges: "Save Changes",
                saving: "Saving...",
                security: "Security",
                currentPassword: "Current Password",
                newPassword: "New Password",
                confirmPassword: "Confirm Password",
                updatePassword: "Update Password",
                emailAddress: "Email Address",
                newEmail: "New Email",
                requestEmailChange: "Request Email Change",
                verifyEmail: "Verify Email",
                verifyEmailDesc: "Unlock full platform access by verifying your email.",
                resendLink: "Resend link",
                sending: "Sending...",
                general: "General",
                messages: {
                    avatarError: "The photo could not be uploaded. Please try again.",
                    profileSuccess: "Profile updated successfully!",
                    profileError: "Failed to update profile",
                    passwordSuccess: "Password updated successfully",
                    passwordMatchError: "New passwords do not match",
                    emailLinkSent: "Verification link sent to {{email}}",
                    emailSent: "Verification email sent!",
                    emailError: "Failed to request email change"
                }
            },
            privacy: {
                deleteMismatch: "Type the confirmation word exactly to delete your account.",
                deleteSuccess: "Your account and your data have been deleted.",
                dataTitle: "Data & Privacy",
                dataDesc: "We take your privacy seriously. Your data is handled in accordance with the General Data Protection Regulation (GDPR). You have the right to access, rectify, or erase your personal data at any time.",
                dangerTitle: "Danger Zone",
                dangerDesc: "Permanently delete your account. This action is irreversible. Your profile, properties, preferences, and personal information will be completely anonymized or removed.",
                deleteConfirmTitle: "Delete Account?",
                deleteConfirmDesc: "This action cannot be undone. All your personal data will be anonymized per GDPR Article 17.",
                deleting: "Deleting...",
                typeConfirm: "Type {{target}} to confirm",
                gdprData: "GDPR & Data"
            },
            preferences: {
                challenge: "Main challenge",
                propertyCount: "Portfolio size",
                tenantCriteria: "Ideal tenant",
                urgency: "Urgency",
                urgencyLevel: "Timeline",
                title: "Matching Preferences",
                matchingCriteria: "Matching Criteria",
                identity: "Identity",
                housing: "Housing",
                location: "Location",
                amenities: "Amenities",
                tenant: "Tenant",
                requirements: "Requirements",
                languages: "Languages",
                maxBudget: "Max Budget",
                minSurface: "Min Surface",
                furnished: "Furnished",
                near: "Near",
                transport: "Transport",
                mustHave: "Must-Have",
                tenantType: "Tenant Type",
                guarantees: "Guarantees",
                rules: "Rules",
                caf: "Housing Assistance",
                cafPreference: "CAF Assistance",
                cafEligibility: "CAF Eligibility",
                updated: "Updated!",
                failed: "Failed to save",
                updating: "Updating...",
                notSet: "Not set",
                options: {
                    all: "All of the above",
                    avoidingFraud: "Avoiding fraud",
                    findingTenants: "Finding tenants",
                    planning: "Just planning",
                    regulations: "Understanding the rules",
                    soon: "In the coming months",
                    urgent: "Urgent",
                    furnished: "Furnished",
                    unfurnished: "Unfurnished",
                    noPreference: "No preference",
                    female: "Female",
                    male: "Male",
                    other: "Other",
                    student: "Students",
                    employee: "Employees",
                    freelancer: "Freelancers",
                    family: "Families",
                    frenchPreferred: "French preferred",
                    international: "International",
                    metro: "Metro",
                    bus: "Bus",
                    rer: "RER/Train",
                    bike: "Bike",
                    fiber: "Fiber",
                    parking: "Parking",
                    balcony: "Balcony",
                    elevator: "Elevator",
                    laundry: "Laundry",
                    dishwasher: "Dishwasher",
                    visale: "Visale",
                    garantme: "GarantMe",
                    parents: "Parents",
                    bank: "Bank",
                    noSmoking: "No Smoking",
                    noPets: "No Pets",
                    noParties: "No Parties",
                    yes: "Yes",
                    no: "No",
                    notSure: "Not sure"
                }
            },
            notifications: {
                title: "Contact Preferences",
                subtitle: "Control how Roomivo communicates with you.",
                saveChanges: "Save Changes",
                saving: "Saving...",
                saved: "Preferences saved!",
                error: "Failed to save preferences",
                channels: "Channels",
                inApp: "In-App",
                inAppDesc: "Real-time alerts within the platform",
                alwaysOn: "Always On",
                email: "Email",
                emailDesc: "Critical updates and activity",
                whatsapp: "WhatsApp",
                whatsappDesc: "Instant mobile notifications",
                frequency: "Frequency",
                primaryMethod: "Primary Method",
                privacyNotice: "Privacy Protected",
                privacyDesc: "Your personal contact details are only shared with checked parties after mutual identification. All initial communication is secured via Roomivo messaging.",
                options: {
                    instant: "Instant",
                    daily: "Daily",
                    weekly: "Weekly"
                }
            },
            legal: {
                terms: {
                    title: 'Terms of Use',
                    subtitle: 'Conditions Générales d\'Utilisation (CGU)',
                    description: 'By using Roomivo, you agree to these terms.',
                    sections: {
                        service: {
                            title: '1. Service Description',
                            content: 'Roomivo is a technology platform where landlords publish listings and tenants apply. It provides tools to check identity and income documents, generate a lease from the official model and sign it electronically. Roomivo is not a real estate agency and does not act on behalf of either party.'
                        },
                        obligations: {
                            title: '2. User Obligations',
                            content: 'Users must provide accurate information. Forgery or deceptive documents result in immediate account termination. You are responsible for account security.'
                        },
                        fraud: {
                            title: '3. Fraud Prevention',
                            content: 'Identity and income checks are automated: a program reads the document you submit and gives a result with its level of confidence. Submitting a forged document, or one that belongs to someone else, is prohibited; the account is closed and the facts may be reported to the authorities.'
                        },
                        liability: {
                            title: '4. Limitation of Liability',
                            content: 'Rental decisions rest solely with the parties involved. Roomivo is not liable for transaction outcomes or user disputes.'
                        }
                    },
                    lastUpdated: 'Last updated: April 2026'
                },
                privacy: {
                    title: 'Privacy Policy',
                    subtitle: 'Data Protection & Trust',
                    description: 'Your data is encrypted and managed with strict adherence to GDPR standards.',
                    sections: {
                        collection: {
                            title: 'Data Collection',
                            content: 'We collect identity, income, and employment data strictly for rental verification purposes.'
                        },
                        encryption: {
                            title: 'Encryption & Data Minimisation',
                            content: 'Data is encrypted in transit (TLS). Verification source documents are processed transiently and deleted after verification — we keep the signed result, not your documents.'
                        }
                    }
                },
                notice: {
                    title: 'Legal Notice',
                    subtitle: 'Mentions Légales',
                    editor: {
                        title: 'Site Editor',
                        company: 'Roomivo',
                        form: 'Student-entrepreneur project — SNEE (National Student-Entrepreneur Status)',
                        capital: 'Not yet incorporated — no SIRET (incubated via PÉPITE Pays de la Loire / Audencia)',
                        hq: 'Contact: contact@roomivo.eu',
                        note: 'Roomivo is a student-entrepreneur project developed under the SNEE (Statut National Étudiant-Entrepreneur), supported by PÉPITE Pays de la Loire (French Ministry of Higher Education) and the Audencia entrepreneurship hub. As a project still in incubation it is not yet registered as a company and has no SIRET number; this notice will be updated upon incorporation.',
                        labels: {
                            company: 'Publisher',
                            form: 'Legal Status',
                            capital: 'Registration',
                            hq: 'Contact'
                        }
                    }
                }
            }
        }
    },
    fr: {
        documents: {
            back: "Retour à l'accueil",
            title: "Vos",
            accent: "documents.",
            subtitle: "Ce que devient chaque papier que vous nous envoyez.",
            checks: {
                title: "Les papiers envoyés pour une vérification",
                body: "Les papiers d'identité, de revenus et du bien sont lus, contrôlés, puis supprimés. Nous ne gardons que le résultat.",
                cta: "Voir les résultats de mes vérifications",
            },
            guarantor: {
                title: "Les papiers du garant",
                body: "Les papiers du garant sont lus, contrôlés, puis supprimés. Nous gardons son revenu mensuel, chiffré, pour dire aux propriétaires s'il atteint 3 fois le loyer.",
                cta: "Gérer mon garant",
            },
            dossier: {
                title: "Votre dossier de location",
                body: "Les fichiers que vous ajoutez à votre dossier de location sont conservés jusqu'à ce que vous les supprimiez.",
                cta: "Ouvrir mon dossier de location",
            },
        },
        verification: {
            hub: {
                back: "Retour à l'accueil",
                title: "Vos",
                accent: "vérifications.",
                subtitle: "Chacune se fait une seule fois. Nous lisons vos papiers, gardons le résultat et supprimons les papiers.",
                stepOf: "Étape {{current}} sur {{total}}",
                stepsLabel: "Vos vérifications",
                loading: "Chargement de vos vérifications",
                error: {
                    title: "Impossible de charger vos vérifications.",
                    body: "Vérifiez votre connexion, puis réessayez.",
                    retry: "Réessayer",
                },
                steps: {
                    identity: "Identité",
                    income: "Revenus",
                    guarantor: "Garant · facultatif",
                    property: "Papiers du bien",
                },
                list: {
                    title: "Où vous en êtes",
                    start: "Commencer",
                    view: "Voir",
                    identityTodo: "Identité : pas encore contrôlée",
                    incomeTodo: "Revenus : pas encore ajoutés",
                    incomeOptional: "Revenus : facultatif, vous avez une garantie",
                    guarantorTodo: "Garant : facultatif",
                    propertyTodo: "Papiers du bien : pas encore contrôlés",
                },
                lockedCta: "Vérifier d'abord mon identité",
                identity: {
                    title: "Votre",
                    accent: "identité.",
                    intro: "Choisissez une pièce d'identité, puis prenez un selfie en direct. Nous comparons les deux, gardons le résultat et supprimons les photos.",
                    done: "Identité contrôlée",
                    detail: "Pièce d'identité lue, avec un selfie en direct",
                    kept: "Nous avons gardé le résultat et supprimé les photos.",
                },
                income: {
                    title: "Vos",
                    accent: "revenus.",
                    intro: "Indiquez d'où viennent vos justificatifs. Nous les lisons, gardons le résultat et les supprimons.",
                    locked: "Vérifiez d'abord votre identité : vos revenus sont rattachés à la personne à qui ils appartiennent.",
                    done: "Revenus contrôlés",
                    kept: "Nous avons gardé le résultat et supprimé les papiers. Jamais le montant.",
                    againBody: "Vous visez un logement au loyer plus élevé ? Refaites la vérification avec ce loyer : son propriétaire verra votre résultat. Le nouveau résultat remplace l'ancien.",
                    again: "Refaire la vérification de mes revenus",
                    optionsLabel: "D'où viennent vos justificatifs ?",
                    french: {
                        title: "Justificatifs français",
                        note: "Bulletins de salaire, contrat de travail, avis d'imposition ou avis de bourse.",
                    },
                    abroad: {
                        title: "Justificatifs étrangers",
                        note: "Revenus à l'étranger, épargne, bourse ou prise en charge par un proche.",
                    },
                },
                guarantor: {
                    title: "Votre",
                    accent: "garant.",
                    intro: "Facultatif. Si une personne ou un dispositif se porte garant de votre loyer, ajoutez-le ici.",
                    locked: "Vérifiez d'abord votre identité : le garant est rattaché à votre profil.",
                    add: "Ajouter un garant",
                    manage: "Modifier mon garant",
                    continue: "Terminer l'ajout des papiers",
                    certificate: "Certificat de garantie contrôlé",
                    studentIntro: "Commencez par là. Visale est une garantie gratuite d'Action Logement pour votre loyer. Avec un certificat, ajouter vos revenus est facultatif.",
                    useIncome: "Je n'en ai pas : ajouter mes revenus",
                    signBy: "Bail à signer au plus tard le {{date}}",
                    limits: "Loyer maximum, charges comprises, d'après votre certificat :",
                    areas: {
                        ile_de_france: "Île-de-France : {{amount}} €",
                        large_city: "Agglomérations de plus de 100 000 habitants : {{amount}} €",
                        elsewhere: "Reste de la France : {{amount}} €",
                    },
                    expired: "Certificat de garantie périmé",
                    expiredDetail: "La date limite pour signer un bail avec ce certificat est dépassée. Ajoutez-en un nouveau.",
                    certificateDetail: "Certificat lu, puis supprimé",
                    sent: "Papiers du garant envoyés",
                    sentDetail: "Ils n'ont pas été lus. Renvoyez-les pour les faire contrôler.",
                    started: "Papiers du garant commencés",
                    startedDetail: "Il manque encore des papiers.",
                    papers: "Papiers du garant contrôlés",
                    papersDetail: "Les propriétaires voient si son revenu atteint 3 fois le loyer, jamais le montant.",
                    none: "Sans garant",
                    noneDetail: "Vous avez choisi de candidater sans garant.",
                },
                property: {
                    title: "Vos",
                    accent: "papiers du bien.",
                    intro: "Envoyez l'avis de taxe foncière d'une annonce. Nous vérifions que votre nom y figure, puis nous le supprimons.",
                    another: "Pour contrôler une autre annonce, envoyez ses papiers ci-dessous.",
                    done: "Papiers du bien contrôlés",
                    detail: "Votre nom correspond à l'avis de taxe foncière",
                    limit: "Cela montre que vous avez la main sur le bien. Cela ne prouve pas qui en est le propriétaire légal.",
                },
                visale: "Pas de garant ? Visale est une garantie gratuite d'Action Logement. Vérifiez sur visale.fr si vous y avez droit.",
                sees: {
                    tenantTitle: "Ce que verra le propriétaire",
                    landlordTitle: "Ce que verra le locataire",
                    note: "Jamais le document, jamais le montant.",
                },
                share: {
                    title: "Partager vos vérifications",
                    body: "Créez un lien signé qui montre vos résultats, jamais vos papiers. Il expire tout seul.",
                    cta: "Créer mon lien",
                    working: "Création du lien…",
                    error: "Impossible de créer le lien. Terminez vos vérifications, puis réessayez.",
                },
                keep: {
                    title: "Ce que nous gardons",
                    identityIncome: "Les papiers d'identité et de revenus sont lus, contrôlés puis supprimés. Nous ne gardons que le résultat.",
                    guarantor: "Les papiers du garant sont lus, contrôlés et supprimés. Nous gardons son revenu mensuel, chiffré, jusqu'à ce que vous le supprimiez.",
                    property: "Les papiers du bien sont lus, contrôlés puis supprimés. Nous ne gardons que le résultat.",
                },
                toast: {
                    done: "C'est fait. Votre résultat est enregistré.",
                },
            },
            buttons: {
                ownership: "Contrôler les papiers du bien",
            },
            intl: {
                bands: {
                    amount_only: "Fonds contrôlés",
                    covers_12m_plus: "Fonds contrôlés : ils couvrent 12 mois de loyer ou plus",
                    covers_6m: "Fonds contrôlés : ils couvrent 6 à 11 mois de loyer",
                    covers_3m: "Fonds contrôlés : ils couvrent 3 à 5 mois de loyer",
                    covers_under_3m: "Fonds contrôlés : ils couvrent moins de 3 mois de loyer",
                    loan_approved: "Prêt étudiant accordé, pas encore versé",
                },
                docTypes: {
                    bank_statement: "Relevé bancaire (le vôtre ou celui d’un proche qui vous aide)",
                    scholarship_letter: "Attestation de bourse",
                    sponsorship_letter: "Lettre de prise en charge",
                    loan_approval: "Accord de prêt étudiant",
                },
                loanHint: "Envoyez uniquement la page qui indique votre nom, le montant et la date. Les propriétaires voient qu’un prêt a été accordé, jamais son montant.",
                docTypeLabel: "Type de document",
                errors: {
                    fundsCurrency: "Impossible de vérifier ces fonds — devise non prise en charge. Essayez un document en euros.",
                    generic: "La vérification a échoué. Réessayez.",
                    incomeCurrency: "Impossible de vérifier ces revenus — devise non prise en charge. Essayez un document en euros.",
                    noConsent: "Veuillez consentir à l'analyse automatisée du document pour continuer",
                    noFile: "Sélectionnez un document",
                },
                fileFormats: "PDF, JPG ou PNG, 10 Mo max",
                fileSelect: "Choisir un document",
                fundsSource: {
                    self: "Les miens",
                    sponsor: "Un garant / parent",
                },
                fundsSourceLabel: "À qui appartiennent ces fonds ?",
                incomeVerified: "Revenus contrôlés (capacité fiscale)",
                paths: {
                    funds: "Épargne / prise en charge",
                    income: "Revenus étrangers",
                },
                rentHint: "Le loyer que vous visez. Les propriétaires ne voient votre résultat que pour des logements à ce loyer ou en dessous.",
                rentLabel: "Loyer mensuel (€) — facultatif",
                rentPlaceholder: "ex : 700",
                submit: "Contrôler ce document",
                submitting: "Vérification…",
                subtitle: "Utilisez des documents hors de France — revenus étrangers, épargne, bourse, prise en charge ou prêt étudiant.",
                successNote: "Votre document a été lu, puis supprimé. Seul le résultat est conservé.",
                title: "Solvabilité internationale",
                toggle: {
                    french: "Documents français",
                    international: "Documents internationaux",
                },
            },
            upload: {
                consent: "Je consens à l'analyse automatisée de mon document par Google Gemini, utilisée uniquement pour extraire les informations nécessaires à la vérification. Le document n'est pas conservé ensuite.",
                consentLink: "Politique de confidentialité",
                consentRequired: "Veuillez consentir à l'analyse automatisée du document pour continuer",
                situationTitle: "D'abord, votre situation",
                situationDesc: "Elle détermine les papiers que nous vous demandons.",
                situationLabel: "Votre situation",
                situationPlaceholder: "Choisissez votre situation",
                situations: {
                    student: "Étudiant",
                    young_professional: "Jeune actif",
                    self_employed: "Indépendant",
                    retired: "Retraité",
                    other: "Autre",
                },
                profileLabel: "Votre profil :",
                profileStandard: "Standard",
                propertyCount: {
                    "1_4": "1 à 4 biens",
                    "5_100": "5 à 100 biens",
                    "100_plus": "Plus de 100 biens",
                },
                propertyLabel: "Quelle annonce ?",
                propertyLoading: "Chargement de vos annonces…",
                propertyPlaceholder: "Choisissez une annonce",
                noProperties: "Vous n'avez pas encore d'annonce. Ajoutez-en une, puis faites contrôler ses papiers.",
                addProperty: "Ajouter une annonce",
                docTypeLabel: "Quel document ?",
                docTypePlaceholder: "Choisissez un document",
                recommended: "conseillé",
                fileLabel: "Votre fichier",
                filePick: "Choisissez un fichier ou déposez-le ici",
                fileFormats: "PDF, JPG ou PNG, 10 Mo maximum",
                submit: "Envoyer pour contrôle",
                uploading: "Envoi…",
                refusals: {
                    unknown_type: "Choisissez un type de document dans la liste.",
                    guarantee: "Un certificat de garantie s'ajoute à l'étape Garant.",
                    unavailable: "La lecture des documents est indisponible pour le moment. Réessayez dans quelques minutes.",
                    unreadable: "Nous n'avons pas pu lire ce document. Envoyez une copie nette de la page entière.",
                    wrong_document: "Ce document ne correspond pas au type choisi. Choisissez le bon type ou envoyez un autre document.",
                    bank_details: "N'envoyez pas de RIB : un propriétaire ne peut pas le demander avant la signature du bail.",
                    name: "Le nom sur ce document ne correspond pas à celui de votre compte. Envoyez un document à votre nom ou corrigez votre nom dans votre profil.",
                    expired_certificate: "La date limite de ce certificat est dépassée. Demandez-en un nouveau, puis envoyez-le ici.",
                    not_income: "Ce document n'indique pas de revenus. Envoyez une fiche de paie, un avis d'imposition ou un relevé de compte.",
                    no_amount: "Ce document n'indique aucun montant. Envoyez-en un qui le précise.",
                    old_payslip: "Cette fiche de paie date de plus de trois mois, ou son mois est illisible. Envoyez-en une récente.",
                    employer: "Le numéro SIRET de l'employeur est introuvable au registre national. Envoyez une copie plus nette ou un autre document.",
                },
                stuck: "Toujours bloqué ? Écrivez-nous :",
                studentHint: "Ce document montre aux propriétaires que vous êtes étudiant. Il ne compte pas comme un revenu : ajoutez aussi une bourse, une épargne ou un garant.",
                heic: "Photo HEIC détectée. Nous l'envoyons telle quelle.",
                errors: {
                    properties: "Nous n'avons pas pu charger vos annonces. Actualisez la page et réessayez.",
                    situation: "Nous n'avons pas pu enregistrer votre situation. Réessayez.",
                    missing: "Choisissez un document et ajoutez votre fichier.",
                    upload: "L'envoi a échoué. Réessayez.",
                    validation: "Ce fichier n'a pas été accepté. Vérifiez-le et réessayez.",
                    session: "Nous n'avons pas pu lancer la vérification. Réessayez.",
                    sessionExpired: "Ce QR code a expiré. Générez-en un nouveau.",
                },
                qr: {
                    making: "Création de votre code…",
                    intro: "Scannez ce code avec votre téléphone. Vous y prendrez les photos.",
                    live: "En attente de votre téléphone",
                    stepsTitle: "Comment ça marche",
                    step1: "Ouvrez l'appareil photo de votre téléphone et scannez le code.",
                    step2: "Choisissez votre pièce d'identité.",
                    step3: "Photographiez-la (recto et verso pour une carte), puis prenez un selfie en direct.",
                    step4: "Cette page passe à la suite d'elle-même une fois que c'est fait.",
                    expiresAt: "Le code expire à {{time}}.",
                    copy: "Copier le lien",
                    copied: "Lien copié",
                    retry: "Réessayer",
                },
                mobile: {
                    intro: "Photographiez votre pièce d'identité, puis prenez un selfie en direct, sur ce téléphone.",
                    loading: "Chargement…",
                    start: "Commencer",
                },
            },
        },
        esign: {
            title: "Signature électronique",
            subtitle: "Les deux parties, dont l'identité a été contrôlée, signent le bail fourni par le bailleur. Roomivo n'en a pas rédigé les clauses et n'atteste pas de sa conformité légale ; il atteste l'identité contrôlée des signataires, l'intégrité du document et l'horodatage.",
            loading: "Chargement du statut de signature…",
            list: {
                title: "Mes baux",
                loading: "Chargement…",
                empty: "Aucun bail pour le moment",
                error: "Impossible de charger vos baux",
                start: "Début",
                month: "mois",
                statusSigned: "Signé",
                problem: "Signaler un problème dans un logement ou suivre un signalement",
                statusToSign: "À signer",
                statusDraft: "Brouillon",
            },
            step: {
                document: "Bail importé",
                landlord: "Le bailleur a signé",
                tenant: "Le locataire a signé",
                evidence: "Preuve émise",
            },
            upload: {
                cta: "Importer votre bail (PDF)",
                hint: "Votre propre document de bail. Roomivo ne le modifie pas.",
                waiting: "En attente du bail : le bailleur doit encore l'importer.",
            },
            sign: {
                ready: "Lisez tout le bail avant de signer.",
                draw: "Dessinez votre signature",
                clear: "Effacer",
                orTyped: "Ou saisissez votre nom complet",
                typedPlaceholder: "Nom complet, comme sur votre pièce d'identité",
                consent: "Je consens à signer ce bail électroniquement (signature simple eIDAS). Je confirme que mon identité a été contrôlée par Roomivo.",
                submit: "Signer le bail",
                waitingOther: "Vous avez signé. En attente de la signature de l'autre partie.",
            },
            document: {
                read: "Lire le bail (PDF)",
                keep: "Télécharger le bail que vous avez signé (PDF)",
            },
            done: {
                title: "Bail signé par les deux parties",
                body: "Une preuve de signature infalsifiable est disponible. Elle enregistre les deux signataires contrôlés, l'empreinte du document (SHA-256) et les horodatages, scellés par la signature Ed25519 de Roomivo.",
                download: "Télécharger la preuve de signature",
            },
            legality: {
                validated: "Notre contrôle automatique n’a rien relevé. Ce n’est pas un avis juridique, et il peut passer à côté d’un problème.",
                flaggedTitle: "Bail joint — non vérifié juridiquement",
                flaggedBody: "Il s'agit d'un contrôle automatique, pas d'un avis juridique. Les points suivants ont été signalés ; vous pouvez néanmoins poursuivre — la signature enregistre qu'ils ont été présentés et acceptés.",
            },
            error: {
                load: "Impossible de charger le statut de signature",
                notPdf: "Le bail doit être un fichier PDF",
                upload: "L'import a échoué",
                noSignature: "Dessinez ou saisissez votre signature",
                noConsent: "Vous devez consentir à signer électroniquement",
                sign: "Échec de la signature",
                evidence: "Impossible de télécharger le dossier de preuve",
                document: "Impossible d’ouvrir le bail. Réessayez dans un instant.",
                notRead: "Ouvrez et lisez d’abord le bail ci-dessus.",
            },
        },
        inbox: {
            propertyFallback: "Bien",
            title: "Boîte de réception",
            unread: "non lu(s)",
            viewAll: "Voir tout",
            empty: "Aucun message pour l'instant",
            emptyDesc: "Vos conversations apparaîtront ici.",
            selectPrompt: "Sélectionnez une conversation",
            selectDesc: "Cliquez sur une conversation pour voir les messages",
            searchPlaceholder: "Rechercher…",
            filters: {
                all: "Toutes",
                active: "Actives",
                archived: "Archivées"
            },
            status: {
                noConversations: "Aucune conversation",
                noConversationsDesc: "Vous n'avez pas encore de messages. Les demandes des locataires apparaîtront ici."
            },
            time: {
                yesterday: "Hier"
            }
        },
        common: {
            confirm: "Confirmer",
            confirm_area: "Valider la zone de recherche",
            yes: "Oui",
            no: "Non",
            continue: "Continuer",
            errors: {
                failed: "L'action n'a pas pu aboutir. Réessayez.",
                unknown: "Une erreur est survenue. Veuillez réessayer.",
            },
            immediate: "Immédiate",
            language: "Langue",
            saving: "Enregistrement…",
            locale: "fr-FR",
            error: {
                notFoundTitle: "Page introuvable",
                notFoundDesc: "La page que vous recherchez n'existe pas, a été déplacée ou est temporairement indisponible.",
                genericTitle: "Une erreur est survenue",
                genericDesc: "Une erreur inattendue s'est produite. Notre équipe technique est prévenue.",
                tryAgain: "Réessayer"
            },
            save: "Enregistrer",
            cancel: "Annuler",
            delete: "Supprimer",
            edit: "Modifier",
            view: "Voir",
            manage: "Gérer",
            viewAll: "Voir tout",
            back: "Retour",
            next: "Suivant",
            submit: "Envoyer",
            loading: "Chargement…",
            recommended: "Recommandé pour votre profil",
            requiredByLaw: "Imposé par la loi",
            close: "Fermer",
            actions: {
                back: "Retour",
                retry: "Réessayer",
                profile: "Mon profil",
                verification: "Vérification d'identité",
                documents: "Documents",
                help: "Aide",
                toComplete: "À compléter"
            },
            verification: {
                intl: {
                    toggle: { french: "Documents français", international: "Documents internationaux" },
                    title: "Solvabilité internationale",
                    subtitle: "Utilisez des documents hors de France — revenus étrangers, épargne, bourse, prise en charge ou prêt étudiant.",
                    paths: { funds: "Fonds / prise en charge", income: "Revenus étrangers" },
                    docTypeLabel: "Type de document",
                    docTypes: {
                        bank_statement: "Relevé bancaire (personnel ou du garant financier)",
                        scholarship_letter: "Attestation de bourse",
                        sponsorship_letter: "Lettre de prise en charge",
                        loan_approval: "Accord de prêt étudiant"
                    },
                    fundsSourceLabel: "À qui appartiennent les fonds ?",
                    fundsSource: { self: "À moi", sponsor: "Parent / prise en charge" },
                    rentLabel: "Loyer mensuel (€) — facultatif",
                    rentPlaceholder: "ex. 700",
                    rentHint: "Le loyer que vous visez. Les propriétaires ne voient votre résultat que pour des logements à ce loyer ou en dessous.",
                    fileSelect: "Sélectionner un document",
                    fileFormats: "PDF, JPG ou PNG, 10 Mo max",
                    errors: {
                        noFile: "Veuillez sélectionner un document",
                        noConsent: "Veuillez consentir à l'analyse automatisée du document pour continuer",
                        fundsCurrency: "Fonds non vérifiables — devise non prise en charge. Essayez un document en EUR.",
                        incomeCurrency: "Revenus non vérifiables — devise non prise en charge. Essayez un document en EUR.",
                        generic: "La vérification a échoué. Veuillez réessayer."
                    },
                    bands: {
                        covers_12m_plus: "Fonds contrôlés — couvrent 12 mois de loyer ou plus",
                        covers_6m: "Fonds contrôlés — couvrent 6 à 11 mois de loyer",
                        covers_3m: "Fonds contrôlés — couvrent 3 à 5 mois de loyer",
                        covers_under_3m: "Fonds contrôlés — couvrent moins de 3 mois de loyer",
                        amount_only: "Fonds contrôlés"
                    },
                    incomeVerified: "Revenus contrôlés (capacité fiscale)",
                    successNote: "Votre document a été analysé puis supprimé — seule la tranche contrôlée est conservée.",
                    submit: "Envoyer pour vérification",
                    submitting: "Vérification…"
                },
                title: "Vérification du profil",
                email: "E-mail",
                questionnaire: "Questionnaire",
                identity: "Identité",
                employment: "Emploi"
            },
            placeholders: {
                factualObservations: "Observations factuelles uniquement — sans opinion ni accusation",
                universityName: "Nom de l'établissement",
                fullName: "Jean Dupont",
                bio: "Quelques mots sur vous…",
                email: "nom@entreprise.com",
                phone: "+33 6 12 34 56 78",
                password: "••••••••",
                newPassword: "Saisissez votre nouveau mot de passe",
                confirmPassword: "Confirmez votre nouveau mot de passe",
                delete: "Tapez SUPPRIMER",
                address: "Commencez à taper une adresse en France…",
                addressLine2: "Bâtiment, étage, appartement… (facultatif)",
                description: "Décrivez votre logement…",
                kitchenSink: "ex. : évier de cuisine",
                school: "Nom de votre école ou université",
                city: "Ville (ex. : Paris, Lyon…)",
                guarantorName: "Nom complet du garant (facultatif)",
                guarantorEmail: "garant@email.com",
                tenantEmail: "locataire@email.com",
                workplaceAddress: "Commencez à saisir l'adresse de votre lieu de travail…",
                year: "ex. : 1985",
                charges: "Ex. : eau froide, entretien des parties communes…",
                disputeObservations: "Saisissez des observations factuelles sur les preuves…",
                search: "Rechercher…",
                selectOption: "Sélectionnez une option…",
                selectUniversity: "Sélectionnez votre université…",
                url: "https://..."
            },
            selected: "sélectionné(s)",
            noResults: "Aucun résultat pour « {{term}} »",
            components: {
                addressAutocomplete: {
                    useTyped: "Utiliser « {{query}} » tel quel",
                    notFound: "Adresse introuvable ? Saisissez-la vous-même",
                    poweredBy: "Données OpenStreetMap",
                    noResults: "Aucune adresse trouvée",
                    restrictedTo: "Limité à :"
                },
                qrCode: {
                    title: "Ajouter les photos du logement",
                    description: "Scannez ce code QR avec votre téléphone pour prendre les photos du bien sur place",
                    codeLabel: "Code de vérification :",
                    copyLinkLabel: "Ou copiez ce lien :",
                    copyButton: "Copier",
                    expiry: "Ce lien expire le {{date}} à {{time}}",
                    instructions: {
                        title: "Instructions :",
                        step1: "Ouvrez le lien sur votre téléphone",
                        step2: "Autorisez l'accès à l'appareil photo et à la localisation",
                        step3: "Prenez les photos dans le logement lui-même",
                        step4: "Prenez des photos de chaque pièce",
                        step5: "L'adresse est ajoutée automatiquement à chaque photo"
                    },
                    toast: {
                        copied: "Lien copié dans le presse-papiers !"
                    }
                }
            }
        },
        // Bios (WP3): required on both sides
        bio: {
            sectionTitle: "Présentation publique",
            firstName: "Prénom (affiché sur vos annonces et candidatures)",
            firstNamePlaceholder: "Marc",
            label: "Courte bio",
            placeholder: "Votre situation (étudiant·e, en poste…), votre rythme de vie, pourquoi cette ville. 40 à 300 caractères.",
            guidance: "Obligatoire pour publier une annonce ou candidater. N'indiquez ni origine, ni religion, ni situation familiale, ni santé, ni coordonnées.",
            saved: "Profil mis à jour",
            saveFailed: "Impossible d'enregistrer. La bio doit faire entre 40 et 300 caractères.",
            noContactDetails: "Votre bio ne doit pas contenir d'email ni de numéro de téléphone.",
            landlordRequired: "Ajoutez une courte bio à votre profil avant de publier — les locataires doivent savoir à qui ils ont affaire.",
            tenantRequired: "Ajoutez une courte bio à votre profil avant de candidater — les propriétaires doivent savoir à qui ils ont affaire.",
            landlordCard: {
                title: "Qui propose ce logement",
                identityVerified: "Identité contrôlée",
                memberSince: "Membre depuis",
                identityNotChecked: "Identité pas encore contrôlée.",
                payNothing: "Ne versez rien avant d'avoir visité le logement et signé le bail.",
            },
        },
        // Listing cards (shared landing + search)
        listing: {
            perMonth: "/ mois",
            cc: "cc",
            hc: "hc",
            furnished: "Meublé",
            furnishedStated: "Meublé · déclaré par le propriétaire",
            unfurnished: "Vide",
            bedroom: "chambre",
            bedrooms: "chambres",
            availableNow: "Disponible immédiatement",
            availableFrom: "Disponible à partir du",
            publishedBy: "Publié par",
            identityVerified: "identité contrôlée",
            propertyPapersChecked: "Papiers du bien contrôlés",
            noPhotos: "Photos en cours d'ajout",
            colocationFrom: "À partir de",
            roomsAvailable: "{{available}}/{{total}} chambres disponibles",
            type: { apartment: "Appartement", house: "Maison", studio: "Studio", room: "Chambre" },
            diff: {
                privateBathroom: "Salle de bain privée",
                balcony: "Balcon",
                terrace: "Terrasse",
                parking: "Parking",
                elevator: "Ascenseur",
            },
        },
        // Landing Page
        landing: {
            home: {
                hero: {
                    tenant: {
                        title1: "Trouvez votre vrai chez-vous.",
                        title2: "En quelques clics.",
                        sub: "Découvrez le logement en photos et en vidéo prises sur place, faites vérifier votre dossier une seule fois, et signez depuis votre téléphone."
                    },
                    landlord: {
                        title1: "Filmez-le une fois.",
                        title2: "Votre logement parle de lui-même.",
                        sub: "Renseignez l'essentiel, photographiez chaque pièce et filmez une visite avec votre téléphone, et recevez des messages d'étudiants qui ont déjà vu le logement.",
                        button: "Publier mon logement",
                        hint: "L'annonce est gratuite. Un seul petit tarif fixe, une seule fois."
                    },
                    search: {
                        lead: "Je cherche",
                        examples: {
                            one: "un studio à Lyon à moins de 600 €",
                            two: "une colocation à Nantes dès septembre",
                            three: "2 chambres, 2 salles de bain à Paris"
                        },
                        understood: "Compris :",
                        try: "Essayez :",
                        button: "Voir les logements",
                        hint: "Pas besoin de compte pour regarder."
                    }
                },
                nodes: {
                    tenant: {
                        film: "Photos et vidéo prises sur place",
                        papers: "Dossier vérifié, puis supprimé",
                        lease: "Le bail officiel français",
                        fee: "Un seul petit tarif, rien de plus"
                    },
                    landlord: {
                        film: "Un seul tour, avec votre téléphone",
                        energy: "Classe énergie retrouvée pour vous",
                        deposit: "Plafond du dépôt calculé",
                        free: "Annonce gratuite"
                    }
                },
                stamp: {
                    line1: "Un seul petit tarif.",
                    line2: "Rien d'autre à payer"
                },
                switch: {
                    tenant: "J'arrive en France",
                    landlord: "Je propose un logement",
                    label: "À qui s'adresse cette page ?"
                },
                stations: {
                    film: {
                        tenant: {
                            title: "Comme si vous y étiez.",
                            body: "Chaque pièce est photographiée sur place, et une visite filmée montre comment le logement s'organise lorsque le propriétaire en enregistre une."
                        },
                        landlord: {
                            title: "Filmez-le une fois.",
                            body: "Ouvrez le lien sur votre téléphone, photographiez chaque pièce et filmez une visite. Les étudiants voient le logement tel qu'il est : ceux qui vous écrivent le connaissent déjà."
                        }
                    },
                    check: {
                        title: "Vérifié une fois. Puis supprimé.",
                        tenant: {
                            body: "Nous lisons vos documents, confirmons ce qu'ils disent, puis les supprimons. Le propriétaire voit le résultat, jamais les papiers. Pas de garant ? Visale est une garantie gratuite d'Action Logement : vérifiez sur visale.fr si vous y avez droit, et nous contrôlerons votre certificat."
                        },
                        landlord: {
                            body: "Les candidats peuvent faire vérifier leur identité et leurs revenus. Vous recevez un résultat clair, sans dossier de papiers d'inconnus à conserver."
                        }
                    },
                    sign: {
                        title: "Signé depuis votre téléphone.",
                        tenant: {
                            body: "Le bail suit le modèle officiel français, avec un dépôt de garantie dans la limite légale. Vous signez tous les deux en ligne et gardez chacun un exemplaire."
                        },
                        landlord: {
                            body: "Le bail est établi à partir de votre annonce, sur le modèle officiel français. Vous signez tous les deux en ligne, sans rien imprimer ni envoyer."
                        }
                    },
                    fee: {
                        title: "Un seul petit tarif. C'est tout.",
                        tenant: {
                            body: "Regarder et candidater ne coûtent rien. Vous payez à Roomivo un seul petit tarif, une seule fois, et rien ensuite."
                        },
                        landlord: {
                            body: "Publier votre logement est gratuit. Vous payez à Roomivo un seul petit tarif fixe, une seule fois, et rien ensuite."
                        }
                    }
                },
                thread: {
                    tenant: "De l'autre bout du monde jusqu'à votre porte",
                    landlord: "De la pièce vide au bail signé"
                },
                final: {
                    title: "Quand vous voulez.",
                    tenant: "Trouver un logement",
                    landlord: "Publier mon logement"
                },
                screens: {
                    watch: {
                        tag: "Pris sur place · 6 pièces",
                        rooms: "Entrée · Cuisine · Chambre",
                        title: "Studio · Lyon 7ᵉ",
                        meta: "Meublé · libre le 1ᵉʳ septembre",
                        button: "Candidater pour ce logement"
                    },
                    film: {
                        prompt: "Faites-nous visiter le logement.",
                        hint: "Partez de la porte d'entrée et passez de pièce en pièce.",
                        recording: "Enregistrement · 1:12",
                        finish: "Terminer →"
                    },
                    scan: {
                        title: "Scannez votre passeport",
                        frame: "Placez la page photo dans le cadre",
                        identity: "Identité vérifiée",
                        rent: "Revenus vérifiés par rapport au loyer",
                        note: "Lu, vérifié, puis supprimé."
                    },
                    applicant: {
                        message: "Quelqu'un a candidaté pour votre studio.",
                        name: "Asha, arrivée le 1ᵉʳ septembre",
                        identity: "Identité vérifiée",
                        rent: "Revenus vérifiés par rapport au loyer",
                        visale: "Certificat Visale contrôlé",
                        accept: "Accepter",
                        decline: "Pas cette fois"
                    },
                    lease: {
                        title: "Votre bail est prêt",
                        note: "Le modèle officiel français, rempli à partir de l'annonce.",
                        button: "Signer"
                    },
                    fee: {
                        free: "Gratuit",
                        fee: "Un seul petit tarif, une fois",
                        tenant: {
                            look: "Regarder les logements",
                            apply: "Candidater"
                        },
                        landlord: {
                            list: "Publier votre logement",
                            applications: "Recevoir des candidatures"
                        },
                        title: "Ce que vous payez à Roomivo",
                        after: "Ensuite",
                        nothing: "Rien",
                        row: "Tarif Roomivo"
                    }
                }
            },
            hero: {
                badge: "Cadre légal",
                colocation: "Colocation",
                title: "Louez avec des preuves, pas des promesses",
                highlight: "des preuves",
                searchPlaceholder: "Où voulez-vous vivre ?",
                searchButton: "Rechercher",
                chips: {
                    identity: "Identités vérifiées",
                    documents: "Documents signés par l'État, vérifiés",
                    media: "Photos géolocalisées vérifiées"
                }
            },
            subtitle: "Les locataires prouvent qu'ils peuvent payer. Les propriétaires prouvent qu'ils sont réels. Personne ne remet ses documents — ni sa caution — à l'aveugle.",
            endorsement: {
                label: "Soutenu par",
                note: "Fondé par des étudiants-entrepreneurs d'Audencia sous le Statut National Étudiant-Entrepreneur (SNEE), PÉPITE Pays de la Loire."
            },
            getStarted: "Commencer",
            signIn: "Se connecter",
            valueProp: {
                desc: "Nous relions bailleurs et locataires grâce à une vérification qui instaure la confiance.",
                title: "Pourquoi Roomivo ?",
                subtitle: "Conçu pour ceux que la location française laisse de côté.",
                dossier: { title: "Une preuve que vous gardez", desc: "Chaque vérification se conclut par un document horodaté et filigrané — à télécharger, et à produire si une transaction tourne mal." },
                proof: { title: "Les propriétaires aussi sont vérifiés", desc: "La personne derrière l'annonce prouve son identité avant votre visite. Sachez qui vous payez avant qu'un seul euro ne parte." },
                legal: { title: "La loi française, intégrée", desc: "Plafonds de dépôt, règles énergétiques, baux conformes — appliqués automatiquement, sans être juriste." },
                funds: { title: "Votre argent reste le vôtre", desc: "Roomivo ne touche jamais au loyer ni au dépôt de garantie. Vous payez directement l'autre partie — en sachant exactement qui elle est." }
            },
            howItWorks: {
                pipeline: "Contact direct",
                title: "Comment ça marche",
                subtitle: "Du premier contact au bail signé — chaque étape vérifiée",
                steps: {
                    profile: { title: "Faites-vous vérifier", desc: "Quelques minutes avec vos documents — puis ils sont supprimés. Vous gardez la preuve, quel que soit votre côté du bail." },
                    matching: { title: "Cherchez et postulez", desc: "Les locataires parcourent des logements vérifiés et postulent avec leur preuve. Les propriétaires reçoivent des candidatures fiables — sans échange de documents par e-mail." },
                    lease: { title: "Signez et emménagez", desc: "Générez un bail conforme au modèle réglementaire français et signez-le numériquement. Chaque partie repart avec une preuve signée." }
                }
            },
            stats: {
                listings: "Annonces actives",
                landlords: "Bailleurs vérifiés",
                matches: "Matchs récents",
                cities: "Villes actives"
            },
            liveUpdates: "Activité de la plateforme en direct",
            cta: {
                tenant: { title: "Vous cherchez un logement ?", desc: "Parcourez des logements vérifiés et candidatez en quelques clics.", button: "Parcourir les annonces" },
                landlord: { title: "Vous êtes propriétaire ?", desc: "Publiez votre annonce et trouvez le locataire idéal.", button: "Publier une annonce" }
            },
            compliance: {
                title: "Conformité réglementaire et données",
                subtitle: "Vos données et contrats sont gérés en stricte conformité avec la loi française et le RGPD.",
                conservation: {
                    title: "Conservation des données",
                    desc: "Les dossiers de candidature sont conservés au maximum 3 ans après le dernier contact, conformément aux recommandations de la CNIL."
                },
                deletion: {
                    title: "Droit à l'effacement",
                    desc: "Demandez la suppression complète et irréversible de votre dossier et de vos pièces à tout moment. Données effacées sous 48 heures."
                },
                renewal: {
                    title: "Bail et renouvellement",
                    desc: "Les baux et calculs d'indexation de loyers sont générés conformément à la Loi Alur et à l'article 10 de la loi du 6 juillet 1989."
                }
            },
            featured: {
                badge: "Explorer",
                title: "Trouvez un logement dans votre ville",
                subtitle: "Parcourez les annonces partout en France — chaque propriétaire et chaque bien passe par nos vérifications.",
                view: "Voir les annonces",
                cities: {
                    paris: "Appartements haussmanniens, studios et colocations",
                    lyon: "Lofts et appartements de la Presqu’île à la Part-Dieu",
                    bordeaux: "Résidences classiques au centre-ville et aux Chartrons"
                },
                mo: "mois",
                tags: {
                    verified: "Vérifié par GPS",
                    popular: "Très demandé"
                }
            },
            footer: {
                backedBy: "Soutenu par",
                gdprCompliant: "Conforme RGPD",
                privacyLink: "Confidentialité",
                secureConnection: "Connexion sécurisée",
                termsLink: "CGU",
                platform: "Plateforme",
                legal: "Juridique",
                support: "Support",
                terms: "CGV",
                privacy: "Confidentialité",
                notices: "Mentions légales",
                help: "Aide",
                slogan: "Là où votre cœur a envie de vivre"
            }
        },
        ui: {
            stop: { done: 'Terminé', now: 'Étape en cours', later: 'À venir' },
        },
        navigation: {
            dashboard: "Accueil",
            listings: "Logements",
            myProperties: "Mes biens",
            messages: "Messages",
            leases: "Baux",
            checks: "Vérifications",
            mobile: "Navigation mobile",
            primary: "Navigation principale",
            home: "Retour à l'accueil"
        },
        cookies: {
            badge: "Votre vie privée",
            categories: {
                analytics: {
                    content: "Statistiques anonymisées et respectueuses de la vie privée, pour repérer les problèmes et améliorer le produit.",
                    title: "Performance",
                },
                necessary: {
                    content: "Nécessaires à la connexion, à la sécurité (CSRF) et à la répartition de charge. Ils ne peuvent pas être désactivés.",
                    title: "Strictement nécessaires",
                },
            },
            sections: {
                categories: {
                    title: "Essentiels et optionnels",
                },
                management: {
                    content: "Vous gardez le contrôle. La plupart des navigateurs permettent de bloquer les cookies, mais bloquer les cookies essentiels mettra fin à votre session Roomivo.",
                    title: "Gérer vos préférences",
                },
            },
            title: "Préférences des cookies",
            description: "Nous utilisons des cookies pour faire fonctionner le site et, si vous l'acceptez, pour mesurer son utilisation. Voir notre {{privacyLink}}.",
            privacyPolicy: "politique de confidentialité",
            essential: {
                title: "Essentiels",
                description: "Authentification, sécurité, fonctionnalités de base"
            },
            analytics: {
                title: "Analyses",
                description: "Statistiques d'utilisation, performance des pages"
            },
            preferences: {
                title: "Préférences",
                description: "Langue, paramètres d'affichage"
            },
            actions: {
                acceptAll: "Tout accepter",
                essentialOnly: "Le nécessaire",
                savePreferences: "Enregistrer mes choix",
                customize: "Personnaliser",
                close: "Fermer"
            }
        },
        verify: {
            identity: {
                title: "Vérification d'identité",
                description: "Vérifiez votre identité, conformément à la réglementation française.",
                selectDocType: "Sélectionnez le type de document",
                passport: "Passeport",
                idCard: "Carte nationale d'identité",
                residencePermit: "Titre de séjour",
                driversLicense: "Permis de conduire",
                step1: "Scannez le code QR avec votre mobile ou continuez ici",
                step2: "Prenez une photo de votre pièce d'identité",
                step3: "Envoyez-la pour une vérification sécurisée",
                consentLabel: "Je consens explicitement au traitement de mes données biométriques et de ma pièce d'identité pour la vérification, conformément à la politique RGPD de Roomivo.",
                consentRequired: "Le consentement est obligatoire pour procéder à la vérification d'identité."
            },
            biometricConsent: {
                title: "Votre consentement explicite",
                subtitle: "Le droit européen (RGPD art. 9) exige votre consentement explicite avant tout traitement biométrique.",
                point1: "Pour vérifier votre identité, nous comparons votre selfie avec la photo de votre pièce d'identité. Il s'agit d'une comparaison faciale biométrique.",
                point2: "Vos images sont traitées de manière transitoire et supprimées immédiatement après la vérification, quel qu'en soit le résultat. Aucune donnée biométrique n'est conservée.",
                point3: "Vous pouvez refuser. Sans l'étape selfie, votre identité reste simplement non contrôlée — vous conservez l'accès complet à votre compte.",
                checkbox: "Je consens explicitement au traitement de mes données biométriques (comparaison faciale par selfie) pour cette vérification d'identité.",
                accept: "Je consens, continuer",
                refuse: "Pas maintenant",
                submitting: "Enregistrement…",
                error: "Impossible d'enregistrer votre consentement. Veuillez réessayer."
            },
            income: {
                title: "Vérification des revenus et ressources",
                description: "En France, les bailleurs attendent en général un loyer qui ne dépasse pas 33 % des revenus : faites vérifier vos ressources.",
                docGuide: "Selon votre situation :",
                studentGuide: "Carte d'étudiant ou certificat de scolarité",
                cdiGuide: "3 derniers bulletins de paie + dernier avis d'imposition",
                freelanceGuide: "Extrait Kbis + 2 derniers avis d'imposition",
                benefitsGuide: "Attestation de droits CAF / APL",
                uploadTaxReturn: "Ajouter votre dernier avis d'imposition",
                uploadPayslips: "Ajouter vos 3 derniers bulletins de paie",
                selectDocType: "Sélectionnez le type de justificatif",
                success: "Justificatif de ressources bien reçu !"
            },
            guarantor: {
                title: "Votre garant",
                description: "La plupart des propriétaires demandent une garantie pour le loyer. Choisissez ce que vous avez.",
                visale: "Garantie Visale (Action Logement)",
                visaleDesc: "Une garantie de loyer gratuite d'Action Logement. Vérifiez votre éligibilité sur visale.fr.",
                garantme: "Garantme (société privée)",
                garantmeDesc: "Une garantie payante proposée par une société privée. Déposez le certificat si vous en avez déjà un.",
                physical: "Un parent ou un proche",
                physicalDesc: "Une personne qui s'engage par écrit à payer le loyer si vous ne le pouvez pas.",
                none: "Sans garant",
                noneDesc: "Vous pouvez candidater quand même. Beaucoup de propriétaires demanderont une garantie.",
                visaleLinkText: "Obtenez votre certificat sur visale.fr",
                garantmeLinkText: "Obtenez votre certificat sur garantme.fr",
                uploadCertificate: "Ajouter le certificat de garantie",
                certificate: {
                    visale: "Envoyez votre visa certifié Visale. Nous lisons votre nom, les plafonds de loyer et la date limite de signature, puis nous le supprimons.",
                    garantme: "Envoyez votre certificat Garantme. Nous lisons votre nom et ses dates, puis nous le supprimons.",
                },
                success: "Certificat contrôlé.",
                verificationFailed: "Le certificat n'a pas pu être contrôlé. Assurez-vous que le document est valide et que le nom correspond à votre compte.",
                deleteConfirm: "Supprimer ce garant ? Les propriétaires ne le verront plus.",
                removed: "Garant supprimé.",
                noneSaved: "C'est noté : vous candidatez sans garant.",
                current: "Votre garant",
                backToChecks: "Retour à mes vérifications",
                state: {
                    checked: "Contrôlé. Les papiers ont été lus, puis supprimés.",
                    unread: "Papiers envoyés, mais pas lus. Envoyez-les de nouveau pour les faire contrôler.",
                    none: "Vous avez choisi de candidater sans garant.",
                },
                papers: {
                    title: "Les papiers de votre garant",
                    intro: "Ajoutez un seul fichier avec tout, ou plusieurs fichiers. Nous les lisons, cochons ce que nous trouvons, puis les supprimons.",
                    steps: {
                        identity: "Identité",
                        identityHow: "Une carte d'identité, un passeport ou un permis de conduire en cours de validité.",
                        address: "Domicile",
                        addressHow: "La dernière quittance de loyer ou taxe foncière, ou une facture d'énergie ou une attestation d'assurance logement de moins de 3 mois.",
                        income: "Revenus",
                        incomeHow: "Les 3 dernières fiches de paie. Ou un relevé récent de retraite ou d'allocations, ou deux années de bilans.",
                        tax: "Avis d'imposition",
                        taxHow: "Le dernier avis d'impôt sur le revenu, français ou étranger.",
                    },
                    consent: "Mon garant est d'accord : Google Gemini lit ses papiers automatiquement, puis nous supprimons les fichiers. Nous gardons ce que nous avons lu, chiffré, jusqu'à ce que tous les papiers soient là (30 jours au plus). Ensuite, nous ne gardons que son revenu mensuel, chiffré, pour dire aux propriétaires s'il atteint 3 fois le loyer. Ils ne voient jamais le montant.",
                    pick: "Choisir les papiers",
                    formats: "PDF ou photos, 10 Mo par fichier. Vous pouvez en envoyer plusieurs à la fois.",
                    reading: "Lecture de {{name}}…",
                    tooBig: "{{name}} dépasse 10 Mo. Envoyez-le en plusieurs parties.",
                    failed: "Nous n'avons pas pu lire ce fichier. Réessayez.",
                    done: "Les papiers de votre garant sont contrôlés.",
                    notCounted: "Ces papiers ne comptent pas :",
                    refusal: "{{kind}} : {{reason}}",
                    readNow: "Renvoyer les papiers",
                    erase: "Effacer ces papiers et recommencer",
                    kinds: {
                        french_id_card: "Carte d'identité",
                        foreign_id_card: "Carte d'identité",
                        passport: "Passeport",
                        driving_licence: "Permis de conduire",
                        residence_permit: "Titre de séjour",
                        rent_receipt: "Quittance de loyer",
                        utility_bill: "Facture d'énergie ou d'eau",
                        home_insurance: "Assurance logement",
                        property_tax_notice: "Taxe foncière",
                        payslip: "Fiche de paie",
                        pension_statement: "Relevé de retraite",
                        benefits_statement: "Relevé d'allocations",
                        accounts: "Bilan",
                        tax_notice: "Avis d'imposition",
                        bank_details: "RIB",
                        bank_statement: "Relevé de compte",
                        lease: "Bail",
                        employment_contract: "Contrat de travail",
                        employer_certificate: "Attestation d'employeur",
                        other: "Autre papier",
                    },
                    reasons: {
                        not_needed: "ne l'envoyez pas, il n'est pas utile ici. Nous n'en avons rien gardé.",
                        not_an_id: "envoyez plutôt une carte d'identité, un passeport ou un permis de conduire.",
                        unknown_paper: "nous ne l'avons pas reconnu.",
                        no_name: "nous n'avons pas pu lire le nom.",
                        unreadable_date: "nous n'avons pas pu lire la date.",
                        expired_id: "date de validité dépassée.",
                        old_payslip: "trop ancienne. Envoyez les trois dernières.",
                        no_amount: "nous n'avons pas pu lire le montant.",
                        old_tax_notice: "trop ancien. Envoyez le dernier.",
                        old_address: "trop ancien. Envoyez un document récent.",
                        old_income: "trop ancien. Envoyez un document récent.",
                        own_paper: "à votre nom. Le garant doit être une autre personne.",
                        other_person: "le nom n'est pas celui des autres papiers. Ils doivent tous être à la même personne.",
                    },
                },
            },
            capture: {
                title: "Capture sécurisée",
            },
        },
        errors: {
            somethingWentWrong: "Une erreur s'est produite",
            tryAgain: "Réessayer",
            goToDashboard: "Retour au tableau de bord",
        },
        gate: {
            modal: {
                later: "Plus tard",
                footerNote: "Vos données sont chiffrées et jamais partagées sans consentement",
                tenant: {
                    identity: {
                        title: "Vérifiez votre identité pour postuler",
                        description: "Les propriétaires font confiance aux locataires contrôlés. Terminez la vérification d'identité pour envoyer votre candidature.",
                        benefit1: "Les propriétaires voient que votre identité a été contrôlée",
                        benefit2: "Un seul contrôle, puis vous postulez partout sur Roomivo",
                        benefit3: "2 minutes suffisent, avec votre pièce d'identité",
                        cta: "Vérifier maintenant",
                    },
                    income: {
                        title: "Vérifiez vos revenus",
                        description: "Montrez aux propriétaires que ce loyer est dans vos moyens.",
                        benefit1: "Connexion bancaire sécurisée ou envoi de vos bulletins de paie",
                        benefit2: "Vos données sont chiffrées et privées",
                        benefit3: "Plus de chances que votre candidature soit acceptée",
                        cta: "Vérifier mes revenus",
                    },
                    default: {
                        title: "Vérification requise",
                        description: "Terminez la vérification pour continuer.",
                        cta: "Vérifier maintenant",
                    },
                },
                landlord: {
                    identity: {
                        title: "Vérifiez votre identité",
                        description: "Les locataires ne partagent leur profil contrôlé qu'avec des propriétaires contrôlés.",
                        benefit1: "Accédez aux profils complets et documents des locataires",
                        benefit2: "Vos annonces indiquent que votre identité a été contrôlée",
                        benefit3: "Établissez la confiance avec les futurs locataires",
                        cta: "Vérifier maintenant",
                    },
                    property_docs: {
                        title: "Faites vérifier les papiers du bien",
                        description: "Déposez un document du bien pour accepter des candidatures. Nous vérifions que le nom qui y figure correspond au vôtre : cela montre que vous avez la maîtrise du bien, pas que vous en êtes propriétaire.",
                        benefit1: "Titre de propriété ou certificat de propriété",
                        benefit2: "Obligatoire avant la signature du bail",
                        benefit3: "Vous protège, vous et vos locataires",
                        cta: "Ajouter les documents",
                    },
                    default: {
                        title: "Vérification requise",
                        description: "Terminez la vérification pour continuer.",
                        cta: "Vérifier maintenant",
                    },
                },
            },
        },
        // Onboarding
        onboarding: {
            progress: {
                label: "Votre progression",
                start: "Premiers pas",
                middle: "À mi-chemin",
                end: "Presque fini"
            },
            intro: {
                lead: "Bienvenue sur",
                accent: "Roomivo.",
                sub: "Quelques questions rapides pour que votre espace montre ce qui compte pour vous. Environ deux minutes, et vous pouvez passer n'importe laquelle.",
                roleLabel: "À qui est destiné ce compte ?",
                pickRole: "Choisissez à qui est destiné ce compte.",
                termsBefore: "J'accepte les",
                termsLink: "Conditions",
                termsMiddle: "et j'ai lu",
                privacyLink: "comment mes données sont utilisées",
                start: "Commencer",
                starting: "Un instant...",
                loading: "Chargement de vos réponses...",
                inviteFrom: "Invitation de {{name}}",
                inviteOpen: "Ouvrir l'invitation"
            },
            stepLabel: "Personnalisation",
            roleDescriptions: {
                tenant: "Je recherche un logement",
                landlord: "Je mets en location",
                property_manager: "Gestionnaire professionnel"
            },
            welcome: "Bienvenue sur Roomivo.",
            letsStart: "Commençons par votre nom",
            ready: "Prêt à trouver votre logement idéal ? Quelques questions rapides pour adapter Roomivo à vos besoins, et c'est parti.",
            timeEstimate: "Environ 2 minutes",
            saving: "Enregistrement…",
            getStarted: "Commencer",
            skip: "Passer pour l'instant",
            pendingInvites: "Invitations en attente",
            teamInvite: "Invitation d'équipe",
            view: "Voir",
            error: {
                complete: "Nous n'avons pas pu enregistrer vos réponses. Veuillez réessayer.",
                roleSwitch: "Nous n'avons pas pu enregistrer à qui est destiné ce compte. Veuillez réessayer.",
                resumeFailed: "Impossible de récupérer vos réponses précédentes. Vous devrez peut-être recommencer.",
                enterName: "Saisissez votre nom complet pour continuer.",
                savingName: "Impossible d'enregistrer votre nom. Réessayez.",
                acceptTerms: "Veuillez accepter la politique de confidentialité et les conditions d'utilisation pour continuer."
            },
            roleSelection: "Je suis…",
            roleDesc: "Sélectionnez votre rôle principal pour personnaliser votre expérience.",
            termsLabel: "J'accepte la",
            and: "et les",
            privacyPolicy: "politique de confidentialité",
            termsOfService: "conditions d'utilisation",
            title: "Bienvenue sur Roomivo",
            back: "Retour",
            continue: "Continuer",
            processing: "Enregistrement de vos réponses…",
            step: "Question {{current}} sur {{total}}",
            university: {
                manualTitle: "Saisie manuelle de l'université",
                help: "Cela nous aide à trouver des logements près de votre campus",
                other: "Autre / mon école n'est pas dans la liste",
            },
            radius: {
                centeredOn: "Centré sur {{city}} — ",
                centeredWorkplace: "Centré sur votre lieu de travail — ",
                help: "déplacez le repère pour choisir votre zone de recherche, et réglez le rayon avec le curseur.",
                areaSize: "Taille de la zone de recherche",
                commuteDesc: "Distance maximale de trajet"
            },
            questions: {
                tenant: {
                    situation: {
                        question: "Quelle situation vous décrit le mieux ?",
                        options: {
                            student: "🎓 Étudiant",
                            young_professional: "💼 Jeune actif",
                            self_employed: "💻 Indépendant",
                            retired: "👴 Retraité",
                            other: "❓ Autre"
                        }
                    },
                    languages: { question: "Quelles langues parlez-vous ?" },
                    contract_type: {
                        question: "Votre situation professionnelle ?",
                        options: { cdi: "CDI", cdd: "CDD", internship: "Stage / Alternance", self_employed: "Indépendant", student: "Étudiant", other: "Autre" }
                    },
                    income: { question: "Vos revenus nets mensuels ?" },
                    university: { question: "Quelle université ou école fréquentez-vous ?" },
                    workplace: { question: "Où travaillez-vous ?" },
                    location_preference: { question: "Où aimeriez-vous habiter ?" },
                    budget: { question: "Quel est votre budget mensuel maximum ?" },
                    furnished_preference: {
                        question: "Meublé ou non meublé ?",
                        options: { furnished: "Meublé", unfurnished: "Non meublé", no_preference: "Pas de préférence" }
                    },
                    min_surface_area: { question: "Surface minimale souhaitée ?" },
                    guarantor_type: {
                        question: "Avez-vous un garant ?",
                        options: { visale: "Visale", garantme: "GarantMe", parents: "Parents", bank: "Caution bancaire", none: "Pas de garant" }
                    },
                    transport_needs: {
                        question: "Quels transports à proximité ?",
                        options: { metro: "Métro", bus: "Bus", rer: "RER / Train", bike: "Station vélo" }
                    },
                    service_needs: {
                        question: "Quels commerces et services à proximité ?",
                        options: { grocery: "Épicerie / Supermarché", hospital: "Hôpital", pharmacy: "Pharmacie", atm: "DAB" }
                    },
                    must_have_amenities: {
                        question: "Vos équipements indispensables ? (3 max.)",
                        options: { fiber: "Fibre", parking: "Parking", balcony: "Balcon", elevator: "Ascenseur", laundry: "Laverie / Lave-linge", dishwasher: "Lave-vaisselle" }
                    },
                    living_arrangement: {
                        question: "Avec qui allez-vous habiter ?",
                        options: { solo: "Seul", couple: "En couple", roommates: "En colocation", family: "En famille" }
                    },
                    move_in_timeline: {
                        question: "Quand souhaitez-vous emménager ?",
                        options: {
                            asap: "Dès que possible (d'ici une semaine)",
                            soon: "Bientôt (d'ici 2 à 4 semaines)",
                            flexible: "Flexible (1 à 3 mois)",
                            browsing: "Je regarde, sans urgence"
                        }
                    },
                    has_pets: {
                        question: "Avez-vous des animaux ?",
                        options: { yes: "Oui", no: "Non" }
                    },
                    is_smoker: {
                        question: "Êtes-vous fumeur ?",
                        options: { yes: "Oui", no: "Non" }
                    },
                    caf_preference: {
                        question: "Cherchez-vous un logement ouvrant droit aux aides de la CAF ?",
                        options: { yes: "Oui, j'ai besoin des APL", no: "Pas de préférence" }
                    }
                },
                landlord: {
                    property_count: {
                        question: "Combien de biens possédez-vous ou gérez-vous ?",
                        options: {
                            "1_4": "1 à 4 biens",
                            "5_100": "5 à 100 biens",
                            "100_plus": "Plus de 100 biens"
                        }
                    },
                    challenge: {
                        question: "Quelle est votre principale difficulté ?",
                        options: {
                            finding_tenants: "Trouver des locataires fiables rapidement",
                            avoiding_fraud: "Éviter les mauvais payeurs / la fraude",
                            regulations: "Comprendre les réglementations locatives",
                            all: "Tout à la fois"
                        }
                    },
                    location: {
                        question: "Où sont situés vos biens ?",
                        placeholder: "ex. : Paris, Lyon, partout en France…"
                    },
                    urgency: {
                        question: "Quand votre logement se libère-t-il ?",
                        options: {
                            urgent: "Urgent (sous 2 semaines)",
                            soon: "Bientôt (sous 1 mois)",
                            planning: "En avance (1 à 3 mois)",
                            exploring: "Je me renseigne, sans plus"
                        }
                    },
                    property_location: { 
                        question: "Où est situé votre bien ?",
                        description: "Saisissez l'adresse complète pour vérifier le bien et le rapprocher du cadastre."
                    },
                    rooms: {
                        question: "Combien de pièces ?",
                        options: { studio: "Studio", "1_bed": "T2 (1 chambre)", "2_bed": "T3 (2 chambres)", "3_plus": "T4 et plus (3 chambres ou plus)" }
                    },
                    property_size: { question: "Surface du bien ?" },
                    furnished_prop: {
                        question: "Le bien est-il meublé ?",
                        options: { furnished: "Meublé", unfurnished: "Non meublé" }
                    },
                    tenant_types: {
                        question: "Quels profils de locataires visez-vous ?",
                        options: { student: "Étudiants", employee: "Salariés", freelancer: "Indépendants", family: "Familles" }
                    },
                    guarantees: {
                        question: "Quelles garanties acceptez-vous ?",
                        options: { visale: "Visale", garantme: "GarantMe", parents: "Parents", bank: "Caution bancaire" }
                    },
                    rules: {
                        question: "Vos règles de vie ?",
                        options: { no_smoking: "Non fumeur", no_pets: "Pas d'animaux", no_parties: "Pas de fêtes", no_preference: "Pas de préférence" }
                    },
                    caf_eligibility: {
                        question: "Votre logement est-il éligible aux aides de la CAF ?",
                        options: { yes: "Oui, il est éligible", no: "Non / je ne sais pas" }
                    }
                }
            }
        },
        actionCenter: {
            allInOrder: "Tout est en ordre",
            noUrgentAction: "Rien d'urgent à faire"
        },
        emailVerification: {
            loading: "Chargement…",
            title: "Vérifiez votre e-mail",
            sentMessage1: "Nous avons envoyé un lien de vérification à",
            sentMessage2: " Ouvrez votre boîte de réception et cliquez sur le lien pour continuer.",
            success: "E-mail de vérification envoyé !",
            sending: "Envoi…",
            resendButton: "Renvoyer l'e-mail de vérification",
            alreadyVerified: "J'ai vérifié mon e-mail →",
            differentAccount: "Se connecter avec un autre compte",
            spamFolder: "Vous ne trouvez pas l'e-mail ? Vérifiez vos spams ou demandez-en un nouveau.",
            bannerText: "Vérifiez votre e-mail pour sécuriser votre compte et débloquer toutes les fonctionnalités. Lien envoyé à",
            bannerResend: "Renvoyer",
            bannerSending: "Envoi…",
            bannerSuccess: "Envoyé !",
            bannerVerified: "Actualiser"
        },
        visitBooking: {
            title: "Planifier une visite",
            success: { booked: "Visite réservée !" },
            error: { bookingFailed: "La réservation n'a pas abouti : le créneau est peut-être déjà pris." },
            confirmed: {
                title: "Visite confirmée !",
                desc: "Votre visite virtuelle est programmée. Vous recevrez un e-mail de confirmation.",
                joinButton: "Rejoindre l'appel vidéo",
                secureLink: "Lien sécurisé via Jitsi Meet"
            },
            selectRoomDesc: "Quelle chambre souhaitez-vous visiter ?",
            slotsAvailable: "créneau{{count}} disponible",
            backToRooms: "Retour aux chambres",
            noSlots: "Aucun créneau disponible pour le moment.",
            bookingInProgress: "Réservation…",
            confirmButton: "Confirmer la visite",
            reserveInstantly: "Réservez ce créneau en un clic.",
            selectTimeSlot: "Sélectionnez un créneau horaire."
        },
        // Dashboard
        tenantHome: {
            greeting: "Bonjour, {{name}}.",
            greetingPlain: "Bonjour.",
            title: "Votre chemin jusqu'à la",
            accent: "porte d'entrée.",
            loading: "Chargement de votre progression",
            error: {
                title: "Impossible de charger votre progression.",
                body: "Vérifiez votre connexion, puis réessayez.",
                retry: "Réessayer",
            },
            next: {
                label: "Votre prochaine étape",
                identity: {
                    title: "Faites vérifier votre identité.",
                    body: "Une pièce d'identité et un selfie en direct. Nous gardons le résultat et supprimons les photos.",
                    cta: "Je m'en occupe",
                },
                guarantee: {
                    title: "Ajoutez votre certificat Visale.",
                    body: "C'est une garantie gratuite pour votre loyer. Si vous n'en avez pas, ajoutez plutôt vos revenus.",
                    cta: "Je m'en occupe",
                },
                income: {
                    title: "Ajoutez vos revenus.",
                    body: "Nous lisons vos justificatifs, gardons le résultat et supprimons les papiers.",
                    cta: "Je m'en occupe",
                },
                sign: {
                    title: "Lisez et signez votre bail.",
                    body: "{{property}} a dit oui. Prenez votre temps : rien n'est signé tant que vous n'avez pas signé tous les deux.",
                    cta: "Lire le bail",
                },
                find: {
                    title: "Trouvez un logement.",
                    body: "Parcourez les annonces et candidatez pour celles qui vous plaisent. Vos vérifications accompagnent chaque candidature.",
                    cta: "Trouver un logement",
                },
                applications: {
                    title: "Où en sont vos candidatures ?",
                    body: "Pour chacune, vous voyez si le propriétaire a répondu.",
                    cta: "Voir mes candidatures",
                },
            },
            stops: {
                label: "Vos quatre étapes",
                find: {
                    title: "Trouver un logement",
                    savedOne: "1 enregistré",
                    savedMany: "{{count}} enregistrés",
                    sentOne: "1 candidature envoyée",
                    sentMany: "{{count}} candidatures envoyées",
                    none: "Aucune candidature envoyée pour l'instant",
                    accepted: "{{property}} a dit oui.",
                    applications: "Voir mes candidatures",
                    search: "Chercher un logement",
                },
                checked: {
                    title: "Contrôlé une fois",
                    identity: "Identité",
                    identityTodo: "Identité · à faire",
                    income: "Revenus",
                    incomeTodo: "Revenus · à faire",
                    guarantor: "Garant",
                    guarantorSent: "Garant · papiers envoyés",
                    guarantorNone: "Sans garant",
                    guarantorOptional: "Garant · facultatif",
                    link: "Ouvrir mes vérifications",
                },
                sign: {
                    title: "Signer le bail",
                    later: "S'ouvre quand un propriétaire dit oui.",
                    preparing: "{{property}} a dit oui. Le propriétaire prépare le bail.",
                    ready: "Votre bail est prêt à être lu.",
                    youSigned: "Vous avez signé. C'est au tour du propriétaire.",
                    done: "Signé par vous deux.",
                    link: "Lire le bail",
                },
                move: {
                    title: "Emménager",
                    body: "Un état des lieux pièce par pièce, signé par vous deux.",
                },
            },
            sees: {
                title: "Ce que voient les propriétaires",
                identity: "Identité contrôlée",
                identityDetail: "Pièce d'identité lue, avec un selfie en direct",
                identityTodo: "Identité : pas encore contrôlée",
                income: "Revenus contrôlés",
                incomeDetail: "Lus sur vos justificatifs. Aucun montant n'est communiqué.",
                incomeTodo: "Revenus : pas encore ajoutés",
                guarantor: "Certificat de garantie contrôlé",
                guarantorSent: "Papiers du garant envoyés",
                note: "Jamais le document, jamais le montant.",
                stampLine1: "Contrôlé une fois.",
                stampLine2: "Puis supprimé",
            },
            bands: {
                ratio3: "3 fois le loyer ou plus",
                ratio25: "Entre 2,5 et 3 fois le loyer",
                ratio2: "Entre 2 et 3 fois le loyer",
                ratioUnder2: "Moins de 2 fois le loyer",
                incomeOnly: "Contrôlés sans loyer de comparaison",
                funds12: "Couvre 12 mois de loyer ou plus",
                funds6: "Couvre de 6 à 12 mois de loyer",
                funds3: "Couvre de 3 à 6 mois de loyer",
                fundsUnder3: "Couvre moins de 3 mois de loyer",
                fundsOnly: "Fonds contrôlés sans loyer de comparaison",
                loanApproved: "Prêt étudiant accordé, pas encore versé",
            },
            messages: {
                one: "Vous avez 1 message non lu.",
                many: "Vous avez {{count}} messages non lus.",
                link: "Ouvrir la messagerie",
            },
            applied: {
                back: "Retour à l'accueil",
                title: "Vos",
                accent: "candidatures.",
                sentOne: "Une candidature envoyée.",
                sentMany: "{{count}} candidatures envoyées.",
                find: "Trouver un logement",
                loading: "Chargement de vos candidatures",
                error: {
                    title: "Impossible de charger vos candidatures.",
                    body: "Vérifiez votre connexion, puis réessayez.",
                    retry: "Réessayer",
                },
                empty: {
                    title: "Rien d'envoyé pour l'instant.",
                    body: "Quand vous candidatez pour un logement, la candidature apparaît ici avec la réponse du propriétaire.",
                    cta: "Trouver un logement",
                },
                sent: "Envoyée le {{date}}",
                untitled: "Un logement",
                steps: {
                    label: "Où en est cette candidature",
                    sent: "Envoyée",
                    review: "À l'étude",
                    answer: "Sa réponse",
                },
                ownerSees: "Le propriétaire voit",
                chips: {
                    identity: "Identité contrôlée",
                    identityTodo: "Identité non contrôlée",
                    income: "Revenus contrôlés",
                    incomeTodo: "Revenus non ajoutés",
                    guarantor: "Garant contrôlé",
                    intro: "Votre présentation",
                },
                addChecks: "Compléter mes vérifications",
                listing: "Voir l'annonce",
                withdraw: "Retirer",
                withdrawLabel: "Retirer votre candidature pour {{property}}",
                accepted: {
                    label: "Acceptée · {{date}}",
                    title: "{{property}} a dit",
                    accent: "oui.",
                    ready: "Votre bail est prêt à être lu. Prenez votre temps : rien n'est signé tant que vous n'avez pas signé tous les deux.",
                    youSigned: "Vous avez signé. C'est au tour du propriétaire.",
                    signed: "Signé par vous deux.",
                    preparing: "Le propriétaire prépare le bail. Il apparaîtra ici dès qu'il sera prêt.",
                    cta: "Lire le bail",
                    also: "A aussi dit oui",
                },
                unavailable: {
                    label: "Plus disponible",
                    body: "Ce logement a été loué à une autre personne ou l’annonce a été retirée. Votre dossier n’est pas en cause.",
                },
                declined: {
                    label: "Pas cette fois",
                    body: "Le propriétaire a choisi quelqu'un d'autre. Vos vérifications restent valables pour votre prochaine candidature.",
                    link: "Voir d'autres logements",
                },
                withdrawn: {
                    label: "Retirée",
                    body: "Vous avez retiré cette candidature.",
                },
                dialog: {
                    title: "Retirer cette candidature ?",
                    body: "Le propriétaire en sera informé, et vous ne pourrez pas revenir en arrière.",
                    cancel: "La garder",
                    confirm: "Retirer",
                    working: "Retrait en cours…",
                },
                toast: {
                    withdrawn: "Candidature retirée.",
                    withdrawError: "Impossible de la retirer. Veuillez réessayer.",
                },
            },
        },
        dashboard: {
            agency: {
                accessManagement: "Gestion des accès",
                activeMandates: "Mandats actifs",
                activeMandatesCount: "{{count}} mandats actifs en gestion",
                applications: "Candidatures en attente",
                avgRentalTime: "Délai moyen de location",
                bulkImport: "Import groupé",
                carteG: "Carte G",
                carteGRequired: "Carte professionnelle française requise",
                compliance: "Conformité de la société",
                csvXml: "CSV / XML",
                daysSuffix: "j",
                enterpriseActions: "Outils agence",
                erpIntegration: "Intégration ERP",
                export: "Exporter en CSV",
                kbisRegistration: "Extrait Kbis",
                kbisRequired: "Extrait de moins de 3 mois requis",
                leased: "Loués",
                managedRevenue: "Revenus gérés",
                mandateManagement: "Gestion des mandats",
                overview: "Vue d'ensemble",
                team: "Équipe",
                title: "Tableau de bord agence",
                uploadCarteG: "Importer",
                uploadKbis: "Importer",
                verifiedLicense: "Carte professionnelle contrôlée",
                verifiedStatus: "Statut contrôlé",
                viewAllProperties: "Voir tous les biens",
                webhooksApi: "API Webhooks",
                welcome: "Bon retour sur Roomivo",
            },
            sections: {
                analytics: "Statistiques du portefeuille",
                facilitation: "Facilitation",
            },
            title: "Tableau de bord",
            welcome: "Bienvenue",
            welcome_desc: "Voici où vous en êtes aujourd'hui.",
            logout: "Déconnexion",
            points: "Points",
            progress: "Progression",
            complete: "Terminé",
            pending: "En attente",
            role: {
                title: "Rôle actif",
                landlord: "Mode propriétaire",
                tenant: "Mode locataire"
            },
            roleSwitcher: {
                title: "Rôles",
                currentSession: "Session actuelle",
                switchTo: "Changer pour",
                unlockNew: "Débloquer un rôle",
                unlockWorkspace: "Débloquer l'espace",
                roles: {
                    tenant: "Locataire",
                    landlord: "Propriétaire",
                    property_manager: "Agence"
                }
            },
            stats: {
                unread: "Messages non lus",
                properties: "Biens",
                propertiesDesc: "Toutes vos annonces",
                activeListings: "Actif",
                activeDesc: "En ligne sur la plateforme",
                pendingApplications: "Candidatures en attente",
                drafts: "Brouillons",
                draftsDesc: "En attente de publication",
                views: "Vues totales",
                viewsDesc: "Depuis le début",
                trustScore: "Score de confiance",
                complete: "Terminez vos vérifications pour augmenter votre score",
                verified: "Votre score de confiance est parfait !",
                improve: "Améliorer le score"
            },
            compliance: {
                title: "Conformité légale",
                alur: "Loi ALUR",
                depositCountdown: "Dépôt de garantie : {{days}} jours restants",
                depositReturned: "Dépôt de garantie restitué",
                depositOverdue: "Restitution en retard de {{days}} jours",
                rentControl: "Encadrement des loyers",
                rentWithinLimit: "Conforme au loyer de référence",
                rentExceeded: "Dépasse la limite de la zone de {{amount}} €/mois",
                dpe: "Diagnostic de performance énergétique (DPE)",
                dpeBanWarning: "Les biens de classe {{rating}} seront interdits à la location en {{year}}",
                noIssues: "Aucun problème dans les contrôles que nous effectuons",
                checksRun: "Contrôlés : classe énergétique (DPE F ou G), loyer au-dessus du loyer de référence lorsqu'il s'applique, délais de restitution du dépôt de garantie et préavis de fin de bail. Ce n'est pas un audit juridique complet.",
                noticePeriod: "Délai de préavis",
                noticeExpiring: "Le bail se termine dans {{days}} jours (préavis en cours)",
                noticeFurnished: "Préavis de 1 mois (meublé)",
                noticeUnfurnished: "Préavis de 3 mois (non meublé)"
            },
            alerts: {
                title: "Vos priorités",
                empty: "Rien d'urgent pour le moment ☕",
                resolve: "Résoudre",
                critical: "Critique",
                warning: "Avertissement",
                info: "Info"
            },
            quickActions: {
                help: "Guides",
                title: "Actions rapides",
                my_disputes: "Mes litiges",
                property_disputes: "Litiges immobiliers",
                disputes: "Litiges",
                applications: "Candidatures",
                search: "Rechercher",
                browse: { title: "Parcourir les logements", desc: "Trouvez votre prochain chez-vous" },
                newProperty: { title: "Nouveau bien", desc: "Publiez un nouveau bien" },
                verify: { title: "Terminer la vérification", desc: "Vérifiez votre identité" },
                messages: { title: "Messages", desc: "Voir la boîte de réception" },
                onboarding: { title: "Premiers pas", desc: "Complétez votre profil" },
                team: { title: "Gestion d'équipe", desc: "Gérer les collaborateurs" },
                analytics: { title: "Analyses", desc: "Performance du portefeuille" }
            },
            verification: {
                title: "Vérification",
                email: "Vérification de l'e-mail",
                identity: "Vérification d'identité",
                employment: "Vérification de l'emploi",
                verified: "Contrôlé",
                pending: "En attente",
                start: "Démarrer la vérification",
                progressLabel: "Progression de la vérification",
                resend: "Renvoyer l'e-mail",
                sending: "Envoi…",
                toast: {
                    success: "E-mail de vérification envoyé ! Consultez votre boîte de réception."
                },
                secureSubtitle: "Vérification sécurisée de l'identité et des documents",
                verification: {
                    title: "Statut de vérification",
                    pageTitle: "Vérification",
                    backToDashboard: "Retour au tableau de bord",
                    progressLabel: "Progression des vérifications",
                    email: "E-mail",
                    identity: "Identité",
                    employment: "Emploi",
                    ownership: "Propriété",
                    verified: "Contrôlé",
                    pending: "En attente",
                    start: "Démarrer",
                    resend: "Renvoyer",
                    sending: "Envoi…",
                    tabs: {
                        identity: "Vérification d'identité",
                        employment: "Vérification de l'emploi",
                        income: "Vérification des revenus",
                        guarantor: "Vérification du garant",
                        property: "Vérification des papiers du bien"
                    },
                    identityTitle: "Vérification d'identité",
                    propertyTitle: "Papiers du bien",
                    resourceTitle: "Vérification des ressources",
                    identityDesc: "Prenez en photo votre pièce d'identité, en direct.",
                    propertyDesc: "Déposez un document de ce bien, comme l'avis de taxe foncière. Nous vérifions que le nom qui y figure correspond au vôtre ; cela ne prouve pas la propriété.",
                    resourceDesc: "Ajoutez vos documents professionnels ou financiers.",
                    success: {
                        identity: "Identité contrôlée !",
                        identityMsg: "Votre identité a été contrôlée.",
                        employment: "Emploi contrôlé !",
                        employmentMsg: "Votre situation professionnelle a été contrôlée."
                    },
                    status: {
                        title: "Statut de la session",
                        awaiting: "En attente de capture",
                        synced: "Synchronisé avec le cloud",
                        live: "Connexion en direct active",
                        expiresAt: "Expire à"
                    },
                    instructions: {
                        title: "Instructions",
                        step1: "Ouvrez l'appareil photo de votre téléphone et scannez le code QR",
                        step2: "Choisissez votre type de document",
                        step3: "Capturez des photos claires du recto et du verso",
                        step4: "Patientez : cet écran se met à jour tout seul"
                    },
                    steps: {
                        detectedProfile: "Profil détecté",
                        selectType: "1. Sélectionnez le type de document",
                        secureCapture: "2. Capture sécurisée"
                    },
                    actions: {
                        back: "Retour au tableau de bord",
                        retake: "Reprendre les photos",
                        uploadSecurely: "Envoyer et vérifier en toute sécurité",
                        uploading: "Envoi et vérification…",
                        mobileWaiting: "En attente de la capture mobile…",
                        generatingSession: "Création d'une session sécurisée…",
                        copy: "Copier",
                        copyLink: "Copier le lien",
                        howItWorks: "Comment ça marche :",
                        scanQr: "Scannez le code QR avec votre téléphone",
                        selectDoc: "Sélectionnez votre type de document",
                        takePhoto: "Prenez une photo claire du document",
                        autoUpdate: "Cette page se mettra à jour automatiquement",
                        chooseDoc: "Choisissez un document…",
                        activateCamera: "Activer la caméra",
                        selectDrop: "Sélectionnez ou déposez le document",
                        fileTypes: "PDF, JPG ou PNG, 10 Mo max",
                        securing: "Sécurisation du document…",
                        submit: "Envoyer pour vérification"
                    },
                    errors: {
                        sessionCreationFailed: "Impossible de créer la session de vérification",
                        missingSelection: "Choisissez un type de document, puis prenez ou ajoutez toutes les photos demandées",
                        validationError: "Erreur de validation",
                        uploadFailed: "L'envoi a échoué. Réessayez."
                    },
                    property: {
                        loading: "Chargement de vos biens…",
                        select: "Choisir le bien",
                        choose: "Choisir un bien…",
                        notFound: "Aucun bien trouvé. Ajoutez d'abord un bien.",
                        count: {
                            few: "1 à 4 biens",
                            medium: "5 à 100 biens",
                            many: "Plus de 100 biens"
                        }
                    },
                    progress: {
                        title: "Progression des vérifications",
                        email: "E-mail",
                        identity: "Identité",
                        employment: "Emploi",
                        ownership: "Propriété",
                        trustScore: "Score de confiance",
                        boost: "Terminez les vérifications pour augmenter votre score",
                        max: "Score de confiance maximum atteint"
                    }
                }
            },
            properties: {
                portfolioManagement: "Gestion du portefeuille",
                yourProperties: "Vos biens",
                description: "Gérez vos annonces et suivez les performances de vos biens.",
                addProperty: "Ajouter un bien",
                listingsCount: "{{count}} annonces",
                filters: {
                    all: "Tous",
                    draft: "Brouillons",
                    active: "Actifs"
                },
                emptyTitle: "Aucun bien trouvé",
                emptyDescription: "Vous n'avez pas encore ajouté de bien. Commencez dès maintenant pour trouver vos futurs locataires."
            },
            roles: {
                tenant: "Locataire",
                landlord: "Bailleur"
            },
            inbox: {
                subtitle: "Toutes vos conversations locatives au même endroit",
                title: "Boîte de réception",
                unread: "non lu(s)",
                viewAll: "Voir tout",
                empty: "Aucun message pour l'instant",
                emptyDesc: "Vos conversations apparaîtront ici.",
                selectPrompt: "Sélectionnez une conversation",
                selectDesc: "Cliquez sur une conversation pour voir les messages",
                searchPlaceholder: "Rechercher…",
                secure: "Échanges sécurisés",
                encrypted: "Connexion chiffrée",
                filters: {
                    all: "Toutes",
                    active: "Actives",
                    archived: "Archivées"
                },
                status: {
                    noConversations: "Aucune conversation",
                    noConversationsDesc: "Vous n'avez pas encore de messages. Les questions sur un logement et leurs réponses apparaîtront ici.",
                    deletedUser: "Compte supprimé"
                },
                time: {
                    yesterday: "Hier"
                },
                tenant: {
                    activity: "Mon activité",
                    applications: "Candidatures",
                    visits: "Visites prévues",
                    favorites: "Favoris",
                    activeDisputes: "Litiges en cours",
                    discover: "Découvrir",
                    recentSearches: "Recherches récentes",
                    noSearches: "Vous n'avez pas encore effectué de recherche.",
                    searchButton: "Chercher un logement"
                },
                landlord: {
                    welcome: "Bienvenue, {{name}}",
                    title: "Tableau de bord propriétaire",
                    gettingStarted: "Commencer",
                    gettingStartedDesc: "Ajoutez votre premier bien pour commencer à recevoir des candidatures",
                    addProperty: "Ajouter un bien",
                    portfolio: "Mon patrimoine",
                    activeProperties: "Biens actifs",
                    applications: "Candidatures",
                    visits: "Visites prévues",
                    messages: "Messages",
                    activeDisputes: "Litiges en cours",
                    analytics: "Analyses",
                    viewsMonth: "Vues ce mois-ci",
                    occupancyRate: "Taux d'occupation",
                    revenue: "Revenu mensuel",
                    viewDetailed: "Voir les analyses détaillées",
                    myTeam: "Mon équipe",
                    collaborate: "Travaillez en équipe",
                    collaborateDesc: "Invitez des collaborateurs pour gérer vos biens ensemble.",
                    inviteMember: "Inviter un membre",
                    recentMessages: "Messages récents",
                    noMessages: "Aucun nouveau message pour l'instant."
                },
                agency: {
                    enterpriseActions: "Outils entreprise",
                    bulkImport: "Import en masse",
                    csvXml: "CSV / XML",
                    erpIntegration: "Intégration ERP",
                    webhooksApi: "API Webhooks",
                    team: "Équipe",
                    accessManagement: "Gestion des accès",
                    overview: "Vue d'ensemble",
                    activeMandates: "Mandats actifs",
                    leased: "Loués",
                    applications: "Candidatures",
                    webhooks: "Webhooks",
                    members: "Membres",
                    analytics: "Analyses",
                    export: "Exporter",
                    totalViews: "Vues totales",
                    conversionRate: "Taux de conversion",
                    avgRentalTime: "Temps moyen de location",
                    daysSuffix: "j",
                    managedRevenue: "Revenu géré",
                    recentActivity: "Activité récente",
                    noActivity: "Aucune activité récente",
                    compliance: "Conformité et vérifications",
                    kbisRegistration: "Extrait Kbis",
                    verifiedStatus: "Statut entreprise contrôlé",
                    kbisRequired: "Extrait de moins de 3 mois requis",
                    uploadKbis: "Importer le Kbis",
                    carteG: "Carte G (carte professionnelle)",
                    verifiedLicense: "Carte professionnelle de gestion contrôlée",
                    carteGRequired: "Requis pour la gestion immobilière en France",
                    uploadCarteG: "Importer la carte G"
                }
            },
            globalFooter: {
                terms: "Conditions générales",
                privacy: "Confidentialité et CNIL",
                cookies: "Politique relative aux cookies",
                gdpr: "Droits RGPD",
                help: "Centre d'aide",
                rights: "Tous droits réservés."
            },
            landlord: {
                addProperty: "Ajouter un bien",
                collaborateDesc: "Invitez des collaborateurs pour gérer vos biens ensemble.",
                gettingStarted: "Premiers pas",
                gettingStartedDesc: "Ajoutez votre premier bien pour recevoir des candidatures, dans le respect de la loi ALUR.",
                inviteMember: "Gérer l'équipe",
                myTeam: "Collaborateurs",
                revenue: "Revenus mensuels",
                title: "Tableau de bord bailleur",
                visits: "Visites programmées",
                welcome: "Bienvenue, {{name}}",
                subtitle: "Espace propriétaire",
                onboarding: {
                    title: "Pour commencer",
                    desc: "Ajoutez votre premier bien pour recevoir des candidatures",
                    button: "Ajouter un bien"
                },
                sections: {
                    quickActions: "Actions rapides",
                    portfolio: "Mon patrimoine",
                    visits: "Gestion des visites",
                    analytics: "Analyses",
                    team: "Mon équipe",
                    inbox: "Messages récents"
                },
                widgets: {
                    visits: {
                        title: "Créneaux de visite",
                        desc: "Définissez vos créneaux pour permettre aux locataires de réserver.",
                        date: "Date",
                        startTime: "Heure de début",
                        add: "Ajouter un créneau",
                        available: "Créneaux disponibles",
                        noSlots: "Aucun créneau défini.",
                        booked: "Réservé"
                    }
                }
            }
        },
        landlordHome: {
            greeting: "Bonjour, {{name}}.",
            greetingNoName: "Bonjour.",
            title: "De la pièce vide au",
            accent: "bail signé.",
            loading: "Chargement de vos logements",
            next: {
                label: "Votre prochaine étape",
                oneApplied: "Quelqu’un a candidaté",
                manyWaiting: "{{count}} candidatures en attente",
                oneTitle: "{{name}} a candidaté pour {{place}}.",
                manyTitle: "Lisez-les et répondez.",
                readAnswer: "Lire et répondre",
                seeAll: "Voir les {{count}} candidatures",
                resultsOnly: "Vous voyez les résultats, jamais leurs papiers.",
                verifyTitle: "Vérifiez votre identité pour les lire.",
                verifyBody: "Les candidats ne partagent leurs contrôles qu’avec des propriétaires dont l’identité a elle-même été contrôlée.",
                verifyAction: "Vérifier mon identité",
                leaseLabel: "Vous avez dit oui",
                leaseTitle: "Préparez le bail avec {{name}}.",
                leaseBody: "Il se remplit à partir de votre annonce, sur le modèle officiel français.",
                leaseAction: "Préparer le bail",
                signTitle: "Le bail de {{place}} n'est pas encore signé par tous.",
                signBody: "Ajoutez le document si ce n'est pas déjà fait, signez-le et voyez si votre locataire a signé.",
                signAction: "Ouvrir mes baux",
                listTitle: "Publiez votre logement.",
                listBody: "Renseignez l’essentiel, puis photographiez chaque pièce et filmez une visite avec votre téléphone. La publication est gratuite.",
                listAction: "Publier mon logement",
                filmTitle: "Filmez {{place}}.",
                filmBody: "Ouvrez le lien sur votre téléphone, photographiez chaque pièce et filmez une visite. Les étudiants voient le logement tel qu’il est.",
                filmAction: "Le filmer",
                publishTitle: "Publiez {{place}}.",
                publishBody: "Il est filmé. Vérifiez les détails et publiez-le pour que les étudiants puissent candidater.",
                publishAction: "Terminer et publier",
                calmLabel: "Tout est calme",
                calmTitle: "Rien à faire pour le moment.",
                calmBody: "Nous vous préviendrons dès que quelqu’un candidatera.",
            },
            thread: {
                label: "{{place}}, étape par étape",
                labelNoPlace: "Votre logement, étape par étape",
                filmed: "Filmé",
                filmedNow: "Photographiez chaque pièce et filmez une visite avec votre téléphone.",
                applicants: "Candidats",
                applicantsWaiting: "{{count}} en attente de votre réponse",
                applicantsNone: "Aucune candidature pour l’instant.",
                applicantsUnpublished: "Les étudiants pourront candidater une fois l’annonce publiée.",
                applicantsDone: "Vous avez dit oui à un candidat.",
                seeApplicants: "Voir les candidats",
                seeLease: "Ouvrir mes baux",
                lease: "Le bail",
                leaseLater: "Préparé à partir de votre annonce dès que vous dites oui.",
                leaseNow: "Préparez-le à partir de la candidature acceptée.",
                leaseDrafted: "Préparé. En attente des deux signatures.",
                leaseSigned: "Signé par vous deux.",
                moveIn: "Jour de l’entrée",
                moveInLater: "Un état des lieux pièce par pièce, signé par vous deux.",
                moveInDone: "État des lieux d’entrée signé par vous deux.",
                energyLookedUp: "Classe énergie {{cls}} · consultée",
                energyTyped: "Classe énergie {{cls}} · saisie par vous",
            },
            places: {
                title: "Vos logements",
                readiness: "Prêt à louer : {{place}}",
                filmed: "Filmé",
                noMedia: "Pas encore filmé",
                film: "Le filmer",
                energy: "Classe énergie {{cls}}",
                fromAdeme: "Consultée auprès de l’ADEME",
                typed: "Saisie par vous",
                noEnergy: "Pas encore de classe énergie",
                addEnergy: "L’ajouter",
                published: "Publié",
                notPublished: "Pas encore publié",
                publish: "Publier",
                edit: "Modifier l’annonce",
                status: {
                    active: "En ligne",
                    draft: "Brouillon",
                    rented: "Loué",
                    inactive: "Archivé",
                },
            },
            count: {
                photoOne: "1 photo",
                photoMany: "{{count}} photos",
                videoOne: "1 vidéo",
                videoMany: "{{count}} vidéos",
            },
            another: {
                title: "Un autre logement à louer ?",
                body: "La publication est gratuite.",
                action: "L’ajouter",
            },
            error: {
                title: "Vos logements ne se sont pas chargés.",
                body: "Vérifiez votre connexion et réessayez.",
                retry: "Réessayer",
            },
        },
        applicants: {
            metaTitle: "Candidatures",
            title: "Ceux qui ont",
            accent: "candidaté.",
            subtitle: "Vous voyez les résultats, jamais leurs papiers.",
            back: "Retour à l’accueil",
            waiting: "En attente de votre réponse",
            answered: "Répondu",
            readAgain: "Relire la candidature ou écrire au candidat",
            appliedFor: "A candidaté pour {{place}} le {{date}}",
            anApplicant: "Un candidat",
            aPlace: "votre logement",
            message: "Son message",
            about: "À propos",
            checked: "Ce que nous avons contrôlé",
            noChecks: "Aucune vérification partagée pour l’instant.",
            checks: {
                identity: "Identité contrôlée",
                identityHow: "Pièce d’identité lue, avec un selfie en direct",
                income: "Revenus comparés au loyer",
                incomeHow: "{{band}}, calculé sur le loyer indiqué lors de la vérification",
                incomeNoBand: "Revenus contrôlés",
                incomeNoBandHow: "Lus sur ses justificatifs de revenus",
                incomeLowerRent: "Contrôlés pour un loyer inférieur à celui de ce logement",
                funds: "Épargne ou financement comparés au loyer",
                fundsSponsor: "{{band}}, apporté par un garant financier",
                loan: "Prêt étudiant accordé",
                loanHow: "Pas encore versé. La banque peut encore le modifier ou l’annuler",
                situation: {
                    student: "Statut étudiant contrôlé",
                    studentHow: "Lu sur un document de son école. Il n’indique pas de revenus",
                    self_employed: "Activité indépendante contrôlée",
                    self_employedHow: "Lue sur un document d’immatriculation. Il n’indique pas de revenus",
                },
                visale: "Certificat Visale contrôlé",
                visaleHow: "Avant de signer le bail, validez la garantie dans votre compte sur visale.fr : le certificat seul ne couvre pas le loyer.",
                guaranteeSignBy: "Bail à signer au plus tard le {{date}}.",
                guaranteeRent: {
                    yes: "Il couvre ce loyer.",
                    no: "Ce loyer dépasse son plafond.",
                    check: "Son plafond dépend de la commune : vérifiez ce loyer sur visale.fr.",
                },
                guarantee: "Certificat de garantie contrôlé",
                papers: "Papiers du garant contrôlés",
                guarantorIncome: {
                    yes: "Revenu d'au moins 3 fois ce loyer.",
                    no: "Revenu inférieur à 3 fois ce loyer.",
                    unknown: "Revenu non comparé à ce loyer.",
                },
                papersRead: "Papiers lus le {{date}}, puis supprimés.",
                papersHow: "Le garant doit encore signer un acte de cautionnement avec le bail.",
                band: {
                    ge30: "3 fois le loyer ou plus",
                    ge25: "2,5 fois le loyer ou plus",
                    ge20: "2 fois le loyer ou plus",
                    lt20: "Moins de 2 fois le loyer",
                },
                fundsBand: {
                    m12: "De quoi couvrir 12 mois de loyer ou plus",
                    m6: "De quoi couvrir 6 à 11 mois de loyer",
                    m3: "De quoi couvrir 3 à 5 mois de loyer",
                    lt3: "Moins de 3 mois de loyer",
                },
            },
            accept: "Accepter",
            decline: "Pas cette fois",
            confirmDecline: "Répondre non à {{name}} ?",
            confirmDeclineBody: "Nous l’en informerons.",
            confirmDeclineYes: "Oui, pas cette fois",
            keep: "Garder ouverte",
            ask: "Poser d’abord une question",
            askLabel: "Votre question pour {{name}}",
            askPlaceholder: "Par exemple : quand souhaitez-vous emménager ?",
            send: "Envoyer",
            cancel: "Annuler",
            sent: "Envoyé. Sa réponse arrivera dans Messages.",
            alreadyTalking: "Vous avez déjà une conversation avec cette personne.",
            openMessages: "Ouvrir Messages",
            saidYes: "Vous avez dit",
            saidYesAccent: "oui.",
            saidYesBody: "Nous avons prévenu {{name}}. Prochaine étape, le bail : il se remplit à partir de votre annonce.",
            buildLease: "Préparer le bail",
            seeLeases: "Voir vos baux",
            noted: "C’est noté.",
            notedBody: "Nous en informerons {{name}}. Vous n’avez rien d’autre à faire.",
            status: {
                approved: "Vous avez dit oui",
                lease_created: "Bail commencé",
                rejected: "Vous avez dit non",
                withdrawn: "Candidature retirée",
                closed: "Logement loué ou retiré",
            },
            emptyTitle: "Aucune candidature pour l’instant.",
            emptyBody: "Quand un étudiant candidate pour l’un de vos logements, il apparaît ici avec ce que nous avons contrôlé.",
            errorTitle: "Les candidatures ne se sont pas chargées.",
            errorBody: "Vérifiez votre connexion et réessayez.",
            retry: "Réessayer",
            actionError: "Cela n’a pas abouti. Réessayez.",
            sendError: "Votre question n’est pas partie. Réessayez.",
            verifyTitle: "Vérifiez votre identité pour lire les candidatures.",
            verifyBody: "Les candidats ne partagent leurs vérifications qu’avec des propriétaires qui ont contrôlé leur propre identité.",
            verifyAction: "Vérifier mon identité",
            loading: "Chargement des candidatures",
        },
        analytics: {
            title: "Vos logements en",
            accent: "chiffres.",
            subtitle: "Comptés à partir de vos annonces, candidatures et messages.",
            live: "Annonces en ligne",
            liveDetail: "Sur {{total}} logements",
            waiting: "Candidatures en attente",
            waitingAction: "Lire et répondre",
            recent: "Candidatures reçues",
            recentDetail: "Depuis le {{date}}",
            opens: "Pages d’annonce ouvertes",
            opensDetail: "Compté chaque fois qu’une autre personne que vous ouvre l’une de vos annonces.",
            unread: "Conversations avec des messages non lus",
            unreadAction: "Ouvrir Messages",
            errorTitle: "Vos chiffres ne se sont pas chargés.",
            errorBody: "Vérifiez votre connexion et réessayez.",
            retry: "Réessayer",
            loading: "Chargement de vos chiffres",
        },
        facilitation: {
            title: "Panneau de facilitation",
            subtitle: "Préservez les preuves et redirigez les parties vers la médiation officielle.",
            neutralNotice: "Roomivo est un facilitateur neutre : nous ne décidons pas qui a raison.",
            allClear: "Tout est en ordre",
            noDisputes: "Aucun litige en cours.",
            reviewDetails: "Examiner les détails",
            backToList: "Retour à la liste",
            evidence: "Preuves",
            inventoryDiff: "Écarts d'inventaire",
            lateFiling: "Dépôt tardif",
            reporter: "Déclarant",
            accused: "Mis en cause",
            reporterEvidence: "Preuves du déclarant",
            counterResponse: "Réponse de l'autre partie",
            noResponse: "Aucune réponse soumise pour le moment.",
            conditionComparison: "Comparaison de l'état",
            item: "Élément",
            before: "Avant",
            after: "Après",
            status: "Statut",
            observations: "Observations (internes, neutres)",
            updateStatus: "Mettre à jour le statut",
            mediationLink: "Lien vers la médiation",
            updateObservations: "Mettre à jour les observations",
            finalizeClose: "Finaliser et clôturer",
            geoVerification: "Vérification GPS",
            distanceFromProperty: "À {{distance}} m du bien",
            alurCheck: "Vérification loi ALUR",
            alurNotice: "Les retenues pour usure normale sont interdites. Les propriétaires ont 2 mois maximum pour restituer le dépôt en cas d'écarts entre les états des lieux.",
            filters: {
                all: "Tous",
                open: "Ouverts",
                awaiting: "En attente",
                review: "En cours d'examen",
                closed: "Clôturés"
            },
            categories: {
                damage: "Dégradation",
                unpaid_rent: "Loyer impayé",
                appliance: "Équipement",
                cleaning: "Ménage",
                shared: "Parties communes",
                other: "Autre"
            },
            moveIn: "ENTRÉE",
            moveOut: "SORTIE",
            distance: "Distance",
            verified: "Contrôlé",
            unverified: "Non contrôlé"
        },
        guide: {
            back: "Retour",
            resourceCenter: "Centre de ressources",
            title: "Guides et conseils",
            subtitle: "Découvrez nos articles pour vous aider dans votre projet immobilier.",
            tenant: {
                title: "Guide du locataire",
                description: "Comprendre le dossier, les garants et le bail."
            },
            landlord: {
                title: "Guide du propriétaire",
                description: "Ce que Roomivo vous aide à faire, étape par étape.",
                steps: {
                    film: { title: "1. Filmer le logement", body: "Scannez le QR code de votre annonce avec votre téléphone et prenez des photos et une vidéo, pièce par pièce. Chaque photo enregistre l'endroit où elle a été prise." },
                    energy: { title: "2. Classe énergétique (DPE)", body: "Indiquez la classe de votre diagnostic de performance énergétique. Roomivo signale un logement classé G : depuis le 1er janvier 2025, il ne peut plus être loué par un nouveau bail." },
                    deposit: { title: "3. Plafond du dépôt de garantie", body: "La loi plafonne le dépôt de garantie sur le loyer hors charges : un mois pour un logement vide, deux mois pour un meublé, aucun pour un bail mobilité. Le formulaire de l'annonce applique ce plafond." },
                    applicants: { title: "4. Candidats contrôlés", body: "Les candidats peuvent faire contrôler leur identité et leurs revenus sur Roomivo. Avec chaque candidature, vous voyez le résultat de chaque vérification et son niveau de confiance." },
                    lease: { title: "5. Bail selon le modèle officiel", body: "Générez le bail à partir du modèle officiel (décret n° 2015-587) avec ses annexes obligatoires. Roomivo ne rédige aucune clause sur mesure." },
                    esign: { title: "6. Signature électronique", body: "Vous et le locataire signez le bail en ligne. Une fois les deux signatures faites, chacun peut télécharger la preuve de signature." }
                }
            }
        },
        properties: {
            filters: { all: "Tous", draft: "Brouillons", active: "En ligne", archived: "Archivés", rented: "Loué", inactive: "Archivé" },
            addProperty: "Ajouter un bien",
            description: "Gérez vos annonces et suivez leurs performances.",
            edit: {
                acceptedTenants: "Profils de locataires acceptés",
                backToProperty: "Retour au bien",
                loading: "Chargement du bien…",
                mediaSection: {
                    addMedia: "Ajouter des photos",
                    count: "{{count}} fichiers ajoutés",
                    manageMedia: "Gérer les photos",
                    noMedia: "Pas encore de photos",
                    title: "Photos et vidéos",
                },
                notFound: "Bien introuvable",
                saveButton: "Enregistrer les modifications",
                saveFailed: "Le bien n'a pas pu être mis à jour",
                saveSuccess: "Bien mis à jour",
                saving: "Enregistrement…",
                title: "Modifier le bien",
                unauthorized: "Vous n'avez pas l'autorisation de modifier ce bien.",
            },
            emptyDescription: "Ajoutez votre premier bien pour commencer à recevoir des candidatures.",
            emptyTitle: "Aucun bien pour l'instant",
            errorLoading: "Impossible de charger vos biens",
            listingsCount: "{{count}} annonces",
            yourProperties: "Vos biens",
            new: {
                title: "Créer une annonce",
                stepStatus: "Étape {{current}} sur 8 : {{status}}",
                initializing: "Commençons",
                exit: "×",
                wizard: {
                    identity: "Identité",
                    location: "Localisation",
                    specs: "Espaces",
                    capacity: "Capacité",
                    pricing: "Loyer",
                    features: "Équipements",
                    narrative: "Description",
                    review: "Récapitulatif"
                },
                error: {
                    mandatoryDpe: "Le diagnostic DPE est obligatoire en France.",
                    invalidPrice: "Saisissez un loyer mensuel valide."
                },
                types: {
                    apartment: "Appartement",
                    house: "Maison",
                    colocation: "Colocation",
                    studio: "Studio",
                    room: "Chambre privée",
                },
                steps: {
                    capacity: {
                        missingCapacity: "Indiquez la capacité d'accueil.",
                    },
                    location: {
                        missingAddress: "Renseignez l'adresse, la ville et le code postal.",
                    },
                    identity: {
                        missingTitle: "Donnez un titre à votre annonce avant de continuer.",
                        label: "01 // Identité",
                        titlePlaceholder: "Titre de l'annonce (ex. : T2 lumineux près du Marais)",
                    },
                    geolocation: {
                        label: "02 // Localisation",
                        city: "Ville",
                        zip: "Code postal",
                        enrichButton: "Voir les transports et lieux à proximité",
                        enriching: "Chargement des données à proximité…",
                        enrichSuccess: "Géolocalisation réussie !",
                        enrichNoCoords: "Impossible de déterminer les coordonnées GPS.",
                        enrichNoPois: "Adresse enregistrée, mais les transports et points d'intérêt à proximité n'ont pas pu être récupérés pour le moment. Vous pouvez réessayer.",
                        enrichRetry: "Actualiser les transports et lieux à proximité",
                        enrichError: "Échec de la géolocalisation.",
                    },
                    details: {
                        missingDetails: "Renseignez les caractéristiques du bien (surface, chambres).",
                        missingDpeRating: "Sélectionnez une classe DPE.",
                        missingDpeValues: "Saisissez les valeurs exactes DPE et GES.",
                        label: "03 // Détails",
                        bedrooms: "Chambres",
                        bathrooms: "Salles de bain",
                        surface: "Surface (m²)",
                        floorNumber: "Étage",
                        groundFloor: "Rez-de-chaussée (RDC)",
                        energyProtocol: "Diagnostic énergétique (DPE)",
                        energyRatingTitle: "Performance énergétique (DPE)",
                        gesLabel: "Émissions de gaz à effet de serre (GES)",
                    },
                    pricing: {
                        leaseDuration: "Durée du bail (mois)",
                        missingJustification: "Un complément de loyer doit être justifié par écrit.",
                        missingRent: "Indiquez le loyer mensuel.",
                        monthlyRent: "Loyer mensuel",
                        chargesLabel: "Charges",
                        allInclusive: "Tout compris",
                        complianceLabel: "Conformité",
                        cafEligible: "Éligible CAF",
                        rentControlTitle: "Encadrement des loyers (loi ELAN)",
                        rentControlToggle: "Activer l'encadrement des loyers",
                        rentControlToggleDesc: "Cochez si le logement se trouve en zone d'encadrement des loyers (ex. : Paris, Lyon, Lille, Bordeaux…)",
                        loyerReferenceLabel: "Loyer de référence (€/m²)",
                        loyerReferenceMajoreLabel: "Loyer de référence majoré (€/m²)",
                        complementLoyerLabel: "Complément de loyer (€)",
                        complementLoyerJustificationLabel: "Justification du complément de loyer",
                        complementLoyerJustificationPlaceholder: "Expliquez pourquoi ce complément est justifié (ex. : vue sur la tour Eiffel, terrasse privative…)",
                        naturalRisksTitle: "Conformité loi ALUR",
                        naturalRisksLabel: "État des risques et pollutions (ERP)",
                        naturalRisksDesc: "Je certifie sur l'honneur que l'état des risques et pollutions (ERP) sera fourni au locataire.",
                        rentControlWarning: "Attention : le loyer de base ({{rentPerSqm}} €/m²) dépasse le loyer de référence majoré ({{maxRentPerSqm}} €/m²). Un complément de loyer est obligatoire.",
                        depositWarningUnfurnished: "Attention : le dépôt de garantie ne peut pas dépasser 1 mois de loyer hors charges pour un logement vide.",
                        depositWarningFurnished: "Attention : le dépôt de garantie ne peut pas dépasser 2 mois de loyer hors charges pour un logement meublé.",
                        decencyWarning: "Attention : la surface habitable est inférieure au seuil légal de décence de 9 m² par occupant."
                    },
                    narrative: {
                        missingDescription: "Rédigez ou générez une description.",
                        label: "07 // Description",
                        descriptionEnPlaceholder: "Rédiger ou générer la description en anglais…",
                        descriptionFrPlaceholder: "Rédiger ou générer la description en français…",
                        aiSuggest: "Suggestion IA",
                        aiSuggestLanguage: "Langue de la description",
                        englishTab: "Anglais",
                        frenchTab: "Français",
                        aiSuggestSuccess: "Description générée par l'IA !",
                        aiSuggestAddressWarning: "Pour une description localisée, veuillez d'abord renseigner l'adresse à l'étape 2."
                    },
                    review: {
                        title: "Vérifier et publier",
                        asset: "Bien",
                        location: "Emplacement",
                        pricing: "Loyer",
                        perMonth: "mois",
                        commitButton: "Créer l'annonce",
                        initializing: "Création…",
                        declaration: "Je déclare que les informations fournies dans cette annonce sont, à ma connaissance, exactes. Je comprends que fournir de fausses informations peut avoir des conséquences juridiques.",
                        declarationRequired: "Vous devez accepter la déclaration avant de créer l'annonce."
                    },
                    success: {
                        title: "Brouillon créé",
                        description: "Votre annonce est enregistrée comme brouillon. Terminez en ajoutant des photos depuis votre téléphone.",
                        forcePublish: "Publier l'annonce",
                        synchronizing: "Publication…",
                        mediaRequired: "Des photos ou vidéos sont requises avant publication — au moins une par pièce.",
                        scanPrompt: "Scannez le QR code avec votre téléphone pour capturer photos et vidéos",
                        gpsTrust: "Les photos prises avec votre téléphone via ce QR code enregistrent l'endroit où elles ont été prises. Une photo prise à l'adresse affiche une marque de localisation sur l'annonce.",
                        published: "Votre annonce est en ligne.",
                        publishFailed: "La publication a échoué. Veuillez réessayer.",
                        return: "Retour au tableau de bord"
                    }
                },
                navigation: {
                    back: "Retour",
                    next: "Continuer"
                },
                sidebar: {
                    title: "Conseils pour l'annonce",
                    description: "Une description détaillée et une adresse précise aident les étudiants à se décider.",
                    optimizationRank: "Qualité de l'annonce",
                    rankValue: "Excellente",
                    networkReach: "Visibilité",
                    reachValue: "Nationale"
                }
            }
        },
        auth: {
            password: {
                rules: {
                    label: "Règles du mot de passe",
                    length: "8 caractères ou plus",
                    letters: "Une majuscule et une minuscule",
                    digit: "Un chiffre",
                    symbol: "Un symbole de la liste",
                    met: "Fait :",
                    unmet: "À faire :",
                    symbols: "Symboles acceptés : {{symbols}}. Le tiret et le tiret bas ne comptent pas."
                },
                errors: {
                    tooShort: "Votre mot de passe doit contenir au moins 8 caractères.",
                    tooLong: "Votre mot de passe peut contenir au plus 128 caractères.",
                    upper: "Votre mot de passe doit contenir une majuscule.",
                    lower: "Votre mot de passe doit contenir une minuscule.",
                    digit: "Votre mot de passe doit contenir un chiffre.",
                    symbol: "Votre mot de passe doit contenir l'un de ces symboles : ! @ # $ % ^ & * ( ) , . ? \" : { } | < >",
                    generic: "Votre mot de passe ne respecte pas les règles."
                }
            },
            apiErrors: {
                emailTaken: "Un compte utilise déjà cet e-mail. Connectez-vous, ou réinitialisez votre mot de passe.",
                badCredentials: "Cet e-mail et ce mot de passe ne correspondent pas.",
                badPassword: "Ce mot de passe n'est pas le bon.",
                inactive: "Ce compte est désactivé. Écrivez-nous si vous pensez qu'il s'agit d'une erreur.",
                tooMany: "Trop de tentatives. Patientez quelques minutes, puis réessayez.",
                verifyFirst: "Confirmez d'abord votre e-mail : ouvrez le lien que nous vous avons envoyé.",
                resetLink: "Ce lien de réinitialisation a expiré ou a déjà servi. Demandez-en un nouveau.",
                verifyLink: "Ce lien de confirmation a expiré ou a déjà servi.",
                alreadyVerified: "Cet e-mail est déjà confirmé.",
                googleUnavailable: "La connexion avec Google n'est pas disponible pour le moment. Utilisez votre e-mail.",
                googleRetry: "La connexion avec Google n'a pas abouti. Réessayez.",
                linkExpired: "Ce lien a expiré ou a déjà servi.",
                emailInvalid: "Saisissez une adresse e-mail valide.",
                nameInvalid: "Votre nom ne peut pas contenir les signes < ou >.",
                phoneInvalid: "Saisissez un numéro de téléphone plus court.",
                checkFields: "Certaines informations semblent incorrectes. Vérifiez le formulaire et réessayez.",
                network: "Impossible de joindre Roomivo pour le moment. Vérifiez votre connexion et réessayez.",
                server: "Un problème est survenu de notre côté. Réessayez dans un instant."
            },
            shell: {
                home: "Roomivo, page d'accueil",
                orEmail: "ou avec votre e-mail"
            },
            logoutAction: "Se déconnecter",
            google_signin: "Se connecter avec Google",
            common: {
                showPassword: "Afficher le mot de passe",
                hidePassword: "Masquer le mot de passe"
            },
            modal: {
                secure: "Roomivo sécurisé",
                close: "Fermer la fenêtre de connexion"
            },
            layout: {
                trustBadge: {
                    security: "Connexion chiffrée",
                    verified: "Profils contrôlés",
                    privacy: "Vie privée protégée"
                }
            },
            forgotEmail: {
                sentAccent: "boîte mail.",
                sentLead: "Consultez votre",
                accent: "e-mail.",
                lead: "Retrouvez votre",
                title: "Trouver votre e-mail",
                subtitle: "Trouvez votre adresse e-mail",
                desc: "Saisissez le nom complet et le numéro de téléphone de votre compte : nous enverrons un rappel à l'adresse e-mail associée.",
                fullName: "Nom complet",
                phone: "Numéro de téléphone",
                submit: "Envoyer un rappel",
                successTitle: "Consultez votre boîte de réception",
                successDesc: "Si un compte correspond aux informations fournies, nous avons envoyé un rappel à son adresse e-mail.",
                errors: {
                    required: "Saisissez votre nom complet et votre numéro de téléphone.",
                    default: "Une erreur s'est produite. Veuillez réessayer."
                }
            },
            logout: {
                accent: "en cours.",
                lead: "Déconnexion",
                title: "Déconnexion en cours",
                subtitle: "Fermeture de votre session sur cet appareil…",
                success: "Déconnexion réussie"
            },
            verifyEmail: {
                failedHint: "Connectez-vous et demandez un nouvel e-mail de confirmation depuis votre compte.",
                failedAccent: "n'a pas fonctionné.",
                failedLead: "Ce lien",
                doneAccent: "confirmé.",
                doneLead: "E-mail",
                checkingAccent: "de votre lien.",
                checkingLead: "Vérification",
                errorSub: "Impossible d'activer votre compte",
                successSub: "Votre compte est maintenant actif",
                verifyingSub: "Vérification de votre lien…",
                title: "Vérification de l'e-mail",
                verifying: "Vérification de votre e-mail…",
                success: "C'est fait !",
                redirecting: "Nous vous emmenons plus loin dans un instant.",
                failed: "Échec de la vérification",
                goToLogin: "Se connecter",
                createNewAccount: "Créer un nouveau compte",
                errors: {
                    noToken: "Il manque le code de ce lien. Ouvrez à nouveau le lien reçu par e-mail.",
                    default: "Impossible de vérifier votre e-mail. Le lien a peut-être expiré."
                }
            },
            forgotPassword: {
                spamHint: "Rien après quelques minutes ? Regardez dans vos courriers indésirables, puis réessayez.",
                sentAccent: "boîte mail.",
                sentLead: "Consultez votre",
                accent: "oublié ?",
                lead: "Mot de passe",
                title: "Réinitialiser votre mot de passe",
                subtitle: "Saisissez votre adresse e-mail : nous vous enverrons un lien pour réinitialiser votre mot de passe.",
                emailLabel: "Adresse e-mail",
                submit: "Envoyer le lien",
                sending: "Envoi en cours…",
                backToSignIn: "Retour à la connexion",
                successTitle: "Consultez votre boîte mail",
                successDesc: "Si un compte existe pour {{email}}, nous avons envoyé des instructions de réinitialisation.",
                errors: {
                    default: "L'e-mail n'a pas pu être envoyé. Réessayez."
                }
            },
            verifyEmailChange: {
                toProfile: "Aller à mon profil",
                doneAccent: "mis à jour.",
                doneLead: "E-mail",
                verifying: "Vérification…",
                verifyingDesc: "Vérification de votre nouvelle adresse e-mail…",
                missingToken: "Le lien est incomplet. Rouvrez-le depuis votre e-mail.",
                successTitle: "E-mail mis à jour",
                successDesc: "Votre adresse e-mail est à jour !",
                redirecting: "Redirection vers votre profil…",
                failedTitle: "Échec de la vérification",
                failedDesc: "Impossible de confirmer le changement d'e-mail. Le lien a peut-être expiré.",
                returnToSettings: "Retour aux paramètres"
            },
            error: {
                accent: "est survenu.",
                lead: "Un problème",
                title: "Une erreur s'est produite",
                description: "Une erreur inattendue s'est produite. Veuillez réessayer ou revenir à la page de connexion.",
                retry: "Réessayer",
                backToLogin: "Retour à la connexion",
                details: "Détails de l'erreur"
            },
            resetPassword: {
                badLinkAccent: "ne fonctionne pas.",
                badLinkLead: "Ce lien",
                doneAccent: "modifié.",
                doneLead: "Mot de passe",
                accent: "mot de passe.",
                lead: "Choisissez un nouveau",
                title: "Nouveau mot de passe",
                subtitle: "Choisissez votre nouveau mot de passe",
                newPasswordLabel: "Nouveau mot de passe",
                confirmPasswordLabel: "Confirmer le mot de passe",
                submit: "Enregistrer mon nouveau mot de passe",
                resetting: "Enregistrement…",
                successTitle: "Mot de passe réinitialisé !",
                successDesc: "Votre mot de passe est modifié. Nous vous emmenons vers la connexion.",
                signInNow: "Se connecter maintenant",
                requirements: "8 caractères minimum, dont une majuscule, une minuscule et un chiffre",
                requestNew: "Demander un nouveau lien",
                errors: {
                    invalidLink: "Lien invalide. Demandez un nouveau lien de réinitialisation.",
                    match: "Les mots de passe ne correspondent pas",
                    length: "Le mot de passe doit faire au moins 8 caractères",
                    uppercase: "Le mot de passe doit contenir au moins une majuscule",
                    lowercase: "Le mot de passe doit contenir au moins une minuscule",
                    number: "Le mot de passe doit contenir au moins un chiffre",
                    special: "Le mot de passe doit contenir au moins un caractère spécial",
                    default: "La réinitialisation a échoué. Le lien a peut-être expiré."
                }
            },
            login: {
                forgotWhichEmail: "Je ne sais plus quel e-mail j'ai utilisé",
                newHere: "Nouveau ici ?",
                forgotIt: "Oublié ?",
                titleAccent: "retour.",
                titleLead: "Bon",
                createOne: "Créez-en un ici",
                emailLabel: "Adresse e-mail",
                or: "ou",
                passwordLabel: "Mot de passe",
                sub: "Vous reprenez là où vous vous étiez arrêté.",
                title: "Bon retour parmi nous",
                subtitle: "Accédez à votre compte",
                email: "E-mail",
                password: "Mot de passe",
                forgotPassword: "Mot de passe oublié ?",
                forgotEmail: "E-mail oublié ?",
                submit: "Se connecter en toute sécurité",
                loading: "Connexion…",
                signingIn: "Connexion en cours…",
                noAccount: "Vous n'avez pas de compte ?",
                signUp: "Créez-en un maintenant",
                createAccount: "Créer un compte",
                connectingGoogle: "Connexion à Google…",
                divider: "ou continuer avec",
                signIn: "Se connecter",
                error: {
                    required: "Tous les champs sont obligatoires",
                    google: "Google n'a pas renvoyé d'identifiants. Réessayez.",
                    googleFail: "La connexion Google a échoué. Veuillez réessayer.",
                    googleScript: "Impossible de charger la connexion Google. Connectez-vous plutôt avec votre e-mail.",
                    loginFail: "Échec de la connexion. Veuillez réessayer.",
                    passwordRequired: "Veuillez saisir votre mot de passe"
                }
            },
            register: {
                marketingOptIn: "Envoyez-moi des nouvelles de temps en temps. Facultatif.",
                privacyLink: "comment mes données sont utilisées",
                termsMiddle: "et j'ai lu",
                termsLink: "Conditions",
                termsBefore: "J'accepte les",
                emailField: "E-mail",
                landlordSub: "L'annonce est gratuite. Filmez-le une fois, puis recevez des messages d'étudiants.",
                agencyLink: "Vous gérez des logements pour des propriétaires ? Créez un compte agence",
                agencyChosen: "Compte agence",
                agencyUndo: "Pas une agence ?",
                agencyAccent: "vos logements.",
                agencySub: "Pour les agences qui louent des logements pour le compte de leurs propriétaires. Publier est gratuit.",
                landlordAccent: "votre logement.",
                landlordLead: "Faisons connaître",
                tenantSub: "Un seul compte pour tout le parcours : les logements, votre dossier, le bail.",
                tenantAccent: "vrai chez-vous.",
                tenantLead: "Trouvons votre",
                roleLabel: "À qui est destiné ce compte ?",
                alreadyHaveAccount: "Vous avez déjà un compte ?",
                confirmPasswordLabel: "Confirmez le mot de passe",
                continue: "Continuer",
                emailLabel: "Adresse e-mail",
                givenNames: "Prénoms",
                surname: "Nom de famille",
                nameHint: "Exactement comme sur votre passeport ou votre carte d'identité.",
                surnameHint: "À laisser vide uniquement si votre pièce d'identité ne comporte qu'un seul nom.",
                gdpr: "J'accepte les conditions générales d'utilisation et la politique de confidentialité (RGPD).",
                marketing: "Envoyez-moi de temps en temps des actualités sur le marché locatif et la législation française.",
                passwordLabel: "Mot de passe",
                phoneLabel: "Numéro de téléphone",
                step: "Étape",
                titles: {
                    step1: "Qui êtes-vous ?",
                    step2: "Vos coordonnées",
                    step3: "Sécurisez votre compte",
                },
                title: "Créez votre compte",
                subtitle: "Rejoignez la plateforme",
                hasAccount: "Vous avez déjà un compte ?",
                signIn: "Se connecter",
                fullName: "Nom complet",
                phone: "Numéro de téléphone",
                optional: "(facultatif)",
                phoneDesc: "Utilisé pour récupérer votre compte si vous oubliez votre e-mail",
                email: "Adresse e-mail",
                password: "Mot de passe",
                confirmPassword: "Confirmer le mot de passe",
                passwordHint: "Au moins 8 caractères",
                passwordStrength: {
                    secure: "Mot de passe sécurisé ",
                    criteria: "/5 critères"
                },
                match: {
                    error: "Les mots de passe ne correspondent pas",
                    success: " Identiques"
                },
                accept: "J'accepte la",
                privacy: "politique de confidentialité",
                and: "et les",
                terms: "conditions d'utilisation",
                consent: {
                    gdpr: "J'accepte la politique de confidentialité et les CGU",
                    error: "Vous devez accepter la politique de confidentialité",
                    marketing: "Recevoir les offres et actualités (facultatif)"
                },
                signingUp: "Création de votre compte…",
                signUp: "Créer un compte",
                submit: "Créer mon compte",
                loading: "Création…",
                connectingGoogle: "Création du compte avec Google…",
                divider: "ou continuer avec",
                role: {
                    label: "Je suis un",
                    question: "Je suis un",
                    tenant: "Locataire",
                    tenantDesc: "Je cherche un logement",
                    landlord: "Propriétaire",
                    landlordDesc: "Je loue un bien",
                    manager: "Gestionnaire",
                    managerDesc: "Je gère des biens"
                },
                strength: {
                    info: "Au moins 8 caractères, avec une majuscule, un chiffre et un symbole",
                    label: "Robustesse du mot de passe",
                    weak: "Faible",
                    medium: "Correct",
                    strong: "Très fort"
                },
                error: {
                    terms: "Acceptez les Conditions pour créer votre compte.",
                    passwordRules: "Votre mot de passe ne respecte pas encore toutes les règles. Consultez la liste en dessous.",
                    nameRequired: "Indiquez vos prénoms.",
                    emailInvalid: "Saisissez une adresse e-mail valide",
                    required: "Le nom et l'e-mail sont obligatoires",
                    privacy: "Vous devez accepter la politique de confidentialité pour créer un compte",
                    mismatch: "Les mots de passe ne correspondent pas",
                    security: "Le mot de passe ne répond pas aux exigences de sécurité",
                    fail: "Nous n'avons pas pu créer votre compte. Veuillez réessayer."
                }
            }
        },
        profileHub: {
            empty: "Aucune préférence pour l’instant.",
            setNow: "Les définir",
            account: "Paramètres du compte",
            notifications: "Notifications",
            privacy: "Confidentialité et vos données",
            location: "Lieu",
            maxBudget: "Budget maximum",
            urgency: "Urgence",
            onMap: "Choisi sur la carte",
            any: "Non précisé",
        },
        profile: {
            preferences: {
                title: "Préférences de location",
            },
            title: "Mon profil",
            back: "Retour",
            accountSettings: "Paramètres du compte",
            notifications: "Notifications",
            privacy: "Confidentialité (RGPD)",
            logout: "Déconnexion"
        },
        property: {
            amenitiesTitle: "Équipements et prestations",
            rooms: {
                title: "Chambres",
                status: {
                    available: "Disponible",
                    occupied: "Occupée",
                },
            },
            landlord: {
                archiveConfirm: "Archiver ce bien ?",
                deleteConfirm: "Supprimer ce bien ? Cette action est irréversible.",
                portfolio: "Gestion de vos biens",
            },
            media: {
                noMedia: "Pas encore de photos",
                gpsVerified: "Pris sur place",
            },
            size: "Surface",
            success: {
                archive: "Bien archivé",
                unarchive: "Bien désarchivé",
            },
            wishlist: {
                added: "Ajouté aux favoris",
                error: "Impossible de mettre à jour les favoris",
                removed: "Retiré des favoris",
            },
            create: {
                title: "Ajouter un nouveau bien",
                subtitle: "Configurez votre annonce en quelques étapes simples.",
                back: "Retour aux biens",
                dpe: {
                    decenceTitle: 'Décence énergétique',
                    decenceG: "Un logement classé G ne peut être loué en résidence principale (bail nouveau ou renouvelé) selon la loi Climat. Vous pouvez tout de même publier cette annonce en affichant sa classe.",
                    decenceAck: "Je comprends que ce logement ne peut être loué en résidence principale dans sa classe énergétique actuelle.",
                    selfDeclared: 'Déclaré — non vérifié auprès de l’ADEME',
                    publishAckRequired: "Confirmez avoir pris connaissance de la classe énergétique vérifiée de ce logement avant de publier. Vérifiez l'étiquette énergie.",
                },
                steps: {
                    basic: "Informations de base",
                    location: "Localisation",
                    details: "Détails du bien",
                    layout: "Agencement des pièces",
                    pricing: "Loyer et conditions",
                    features: "Équipements et atouts",
                    review: "Récapitulatif"
                },
                basic: {
                    title: "Informations de base",
                    propertyTitle: "Titre de l'annonce",
                    propertyTitlePlaceholder: "ex. : charmant T2 au centre de Paris",
                    propertyType: "Type de bien",
                    description: "Description du bien",
                    descriptionPlaceholder: "Décrivez les points forts de votre bien…",
                    type: "Type"
                },
                location: {
                    title: "Localisation du bien",
                    address: "Adresse",
                    addressPlaceholder: "Commencez à taper votre adresse…",
                    addressLine2: "Bâtiment, étage, appartement",
                    addressLine2Placeholder: "Facultatif",
                    city: "Ville",
                    postalCode: "Code postal",
                    autoDetect: "Détection automatique",
                    autoDetectDesc: "Utilisez l'IA pour détecter les transports et points d'intérêt à proximité de votre adresse.",
                    autoDetectBtn: "Détecter les alentours",
                    detecting: "Détection…",
                    found: "{{count}} transports trouvés",
                    foundLandmarks: "{{count}} points d'intérêt trouvés"
                },
                details: {
                    dpeValue: "Valeur DPE (kWh/m²/an)",
                    gesValue: "Valeur GES (kg CO₂/m²/an)",
                    title: "Détails du bien",
                    bedrooms: "Chambres",
                    bathrooms: "Salles de bain",
                    size: "Surface habitable (m²)",
                    floor: "Étage",
                    furnished: "Logement meublé",
                    energyRatingTitle: "Performance énergétique (DPE)",
                    energyRatingDesc: "La loi française impose d'afficher l'étiquette énergie sur toutes les annonces.",
                    dpeLabel: "Classe énergie (DPE)",
                    gesLabel: "Émissions de GES",
                    dpePlaceholder: "Choisissez une classe",
                    surfaceType: "Type de mesure de surface",
                    loiCarrezDesc: "Mesure officielle obligatoire pour les copropriétés.",
                    constructionYear: "Année de construction"
                },
                layout: {
                    title: "Agencement et capacité",
                    globalTitle: "Informations générales",
                    capacity: "Capacité totale",
                    pieces: "Nombre de pièces",
                    livingRoom: "Surface séjour (m²)",
                    kitchen: "Type de cuisine",
                    commonAreas: "Parties communes",
                    bedroomTitle: "Chambre {{number}}",
                    bedroomDetails: "Literie et surface",
                    bedroomDesc: "Description de la chambre",
                    surface: "Surface (m²)",
                    roomCapacity: "Capacité",
                    bedding: "Type de lit",
                    roomDescLabel: "Notes (facultatif)",
                    roomDescPlaceholder: "ex. : vue sur jardin, placard intégré…",
                    decencyNotice: "Roomivo applique les critères de décence français (9 m² minimum par occupant).",
                    colocationToggle: "Louez-vous à la chambre (colocation) ?",
                    roomRent: "Loyer (€/mois)",
                    roomDecencyWarning: "Une chambre louée seule doit faire au moins 9 m² (décence).",
                    amenities: "Équipements de la pièce",
                    amenityPlaceholder: "Ajouter un équipement…"
                },
                pricing: {
                    ccFull: "Loyer CC",
                    hcFull: "Loyer HC",
                    ccDesc: "Charges comprises",
                    hcDesc: "Hors charges",
                    typeLabel: "Type de loyer",
                    chargesPlaceholder: "ex : 100",
                    depositLimit: "Maximum : 1 mois de loyer hors charges (vide) ou 2 mois (meublé). Aucun dépôt pour un bail mobilité.",
                    included: "Incluses",
                    preset1mHC: "1 mois hors charges ({{amount}} €)",
                    preset2mHC: "2 mois hors charges ({{amount}} €)",
                    depositWarning: "La loi française plafonne le dépôt de garantie selon que le logement est loué vide ou meublé.",
                    flexibleDuration: "Flexible / indéterminée",
                    guarantor: {
                        title: "Garant",
                        typesLabel: "Garants acceptés",
                        elanNotice: "Conforme à la loi ELAN",
                        incomeMultipleLabel: "Revenus exigés (en multiple du loyer)",
                    },
                    leaseDuration: "Durée du bail",
                    rentControl: {
                        title: "Encadrement des loyers",
                        desc: "Ce bien est situé en zone d'encadrement des loyers.",
                        link: "Consulter la réglementation locale",
                    },
                    title: "Loyer et charges",
                    monthlyRent: "Loyer de base mensuel",
                    charges: "Charges mensuelles",
                    chargesDesc: "Entretien, eau, etc.",
                    availableFrom: "Disponible à partir du",
                    deposit: "Dépôt de garantie",
                    cafEligible: "Éligible CAF",
                    cafEligibleDesc: "Ce logement est éligible aux aides au logement (APL/CAF).",
                },
                features: {
                    title: "Équipements et alentours",
                    amenities: "Équipements généraux",
                    customAmenities: "Équipements personnalisés",
                    addAmenity: "Ajouter un équipement",
                    transport: "Transports à proximité",
                    landmarks: "Environnement et points d'intérêt"
                },
                review: {
                    title: "Récapitulatif"
                },
                media: {
                    draftSaved: "Brouillon enregistré !",
                    uploadDesc: "Scannez le code QR ci-dessous avec votre téléphone pour prendre et ajouter les photos et vidéos de ce bien.",
                    roomProgress: "Photos et vidéos par chambre",
                    fileCount: "{{count}} fichiers",
                    publishedTitle: "Annonce publiée !",
                    publishedDesc: "Votre annonce est en ligne et visible par les locataires.",
                    filesUploaded: "{{count}} fichiers ajoutés",
                    readyToPublish: "Prêt à publier !",
                    roomsMissing: "{{count}} chambres sans photo",
                    noMedia: "Aucune photo ni vidéo pour le moment",
                    qrInstructions: "Utilisez le code QR pour ajouter des photos de chaque chambre.",
                    checkStatus: "Actualiser le statut",
                    publishing: "Publication…",
                    publishBtn: "Publier l'annonce",
                    viewBtn: "Voir l'annonce",
                    backToProperties: "Retour à mes biens",
                    uploadAllToPublish: "Ajoutez des photos pour chaque chambre avant de publier"
                },
                errors: {
                    dpeGBan: "Les logements classés G ne peuvent plus être mis en location depuis janvier 2025 (loi Climat).",
                    createFailed: "Impossible de créer le bien. Vérifiez le formulaire et réessayez.",
                    publishFailed: "La publication a échoué. Vérifiez que chaque chambre a au moins une photo ou une vidéo."
                },
                validation: {
                    required: "Remplissez tous les champs obligatoires",
                    enrichSuccess: "Informations de localisation ajoutées !",
                    enrichFail: "Impossible de compléter automatiquement la localisation"
                },
                status: {
                    creating: "Création de votre annonce…"
                },
                btn: "Créer le bien"
            },
            error: {
                notFound: "Bien introuvable",
                deleteSuccess: "Bien supprimé",
                deleteFail: "Impossible de supprimer le bien",
                publishSuccess: "Bien publié !",
                publishFail: "Impossible de publier le bien"
            },
            actions: {
                publishNow: "Publier l’annonce",
                archive: "Archiver",
                preview: "Aperçu",
                unarchive: "Désarchiver",
                back: "Retour aux annonces",
                edit: "Modifier le bien",
                publishing: "Publication…",
                publish: "Publier l'annonce",
                delete: "Supprimer le bien",
                deleteConfirm: "Voulez-vous vraiment supprimer ce bien ? Cette action est irréversible.",
                apply: "Candidater",
                message: "Contacter le propriétaire"
            },
            status: {
                verified: "Papiers du bien contrôlés",
                published: "Publié",
                draft: "Brouillon",
                available: "Disponible à partir du",
                notPublishedNotice: "Ce bien est actuellement en brouillon et n'est pas visible pour les locataires.",
                stats: "Statistiques de l'annonce",
                views: "Vues totales",
                listed: "Mis en ligne le",
                publishedAt: "Publié le"
            },
            apply: {
                title: "Candidater pour ce logement",
                desc: "Envoyez une candidature au propriétaire. Assurez-vous que votre profil et votre dossier sont complets pour augmenter vos chances.",
                placeholder: "Présentez-vous au propriétaire et dites-lui ce qui vous plaît dans ce logement…",
                cancel: "Annuler",
                send: "Envoyer ma candidature",
                sending: "Envoi en cours…",
                success: "Candidature envoyée !",
                error: "La candidature n'a pas pu être envoyée"
            },
            detailsTitle: "Détails du bien",
            bedrooms: "Chambres",
            bathrooms: "Salles de bain",
            floor: "Étage",
            furnished: "Meublé",
            yes: "Oui",
            no: "Non",
            energyTitle: "Performance énergétique",
            utilitiesTitle: "Charges et services",
            includedInRent: "Inclus dans le loyer",
            utilities: {
                wifi: "Wi-Fi haut débit",
                elec: "Électricité",
                gas: "Gaz",
                water: "Eau",
                includedDesc: "Les charges listées ci-dessus sont incluses dans le loyer mensuel.",
                notIncludedDesc: "Aucune charge n'est incluse dans le loyer mensuel."
            },
            amenities: "Équipements",
            layout: "Agencement du logement",
            bedroom: "Chambre",
            persons: "{{count}} personnes",
            person: "{{count}} personne",
            bed: "Lit",
            location: "Localisation",
            transport: "Transports en commun",
            landmarks: "Points d'intérêt à proximité",
            price: {
                investment: "Budget",
                perMonth: "par mois",
                total: "Total",
                deposit: "Dépôt de garantie",
                charges: "Charges",
                included: "Comprises",
                excluded: "En sus"
            },
            guarantor: {
                title: "Garant",
                required: "Requis",
                notRequired: "Non requis",
                visale: "Visale",
                garantme: "Garantme",
                physical: "Personne physique",
                organisation: "Organisme"
            },
            amenity_labels: {
                elevator: "Ascenseur",
                balcony: "Balcon",
                parking: "Parking",
                garden: "Jardin",
                terrace: "Terrasse",
                cellar: "Cave",
                pool: "Piscine",
                gym: "Salle de sport",
                security: "Sécurité",
                cupboard: "Placard",
                chair: "Chaise",
                desk: "Bureau",
                private_bathroom: "Salle de bain privée",
                air_conditioning: "Climatisation",
                wardrobe: "Penderie",
                bookshelf: "Bibliothèque",
                tv: "Télévision",
                mini_fridge: "Mini-frigo",
                mirror: "Miroir",
                curtains: "Rideaux",
                blinds: "Stores",
                lamp: "Lampe",
                nightstand: "Table de chevet",
                socket_near_bed: "Prise près du lit",
                ethernet_port: "Port Ethernet",
                window: "Fenêtre",
                skylight: "Velux / Lucarne"
            },
            bedding: {
                single: "Lit simple",
                double: "Lit double",
                queen: "Queen size (160 cm)",
                king: "King size (180 cm)",
                bunk_bed: "Lits superposés",
                sofa_bed: "Canapé-lit",
                none: "Aucun"
            },
            type: {
                apartment: "Appartement",
                house: "Maison",
                studio: "Studio",
                room: "Chambre"
            },
            energy: {
                rating: {
                    A: "(Très performant)",
                    B: "(Performant)",
                    C: "(Modéré)",
                    D: "(Standard)",
                    E: "(Peu performant)",
                    F: "(Consommation élevée)",
                    G: "(Consommation très élevée)"
                }
            },
            surface: {
                loi_carrez: "Loi Carrez",
                standard: "Standard"
            },
            pricing: {
                cafEligible: "Éligible CAF",
                ccDesc: "Charges comprises",
                ccFull: "Loyer CC",
                chargesPlaceholder: "ex. : 100",
                depositLimit: "Maximum : 1 mois de loyer hors charges (vide) ou 2 mois (meublé). Aucun dépôt pour un bail mobilité.",
                depositWarning: "La loi française plafonne le dépôt de garantie selon que le logement est vide ou meublé.",
                guarantor: {
                    elanNotice: "Conforme à la loi ELAN",
                    title: "Informations sur le garant",
                    typesLabel: "Garants acceptés"
                },
                hcDesc: "Hors charges",
                hcFull: "Loyer HC",
                maxLabel: "Maximum",
                rentControl: {
                    desc: "Ce bien est situé en zone d'encadrement des loyers.",
                    link: "Vérifier la réglementation locale",
                    title: "Encadrement des loyers"
                },
                typeLabel: "Type de loyer"
            },
            available: "Disponible",
            chargesIncluded: "CC",
            chargesExcluded: "HC",
            plusCharges: "+ {{amount}} € de charges",
            beds: "{{count}} lits",
            colocOk: "Coloc acceptée",
            guarantorReq: "Garant requis",
            noGuarantor: "Sans garant",
            loginToView: "Connectez-vous pour voir les détails",
            locationTitle: "Emplacement",
            locationApproximate: "La carte montre seulement le quartier. L'adresse exacte s'affiche quand le propriétaire vous accepte.",
            videoDownloadHint: "Filmée par le propriétaire",
            criteria: {
                title: "Critères du bailleur",
                whatLandlordRequires: "Ce que demande le bailleur",
                minLeaseDuration: "Durée de location minimale",
                flexible: "Flexible",
                months: "{{count}} mois",
                guarantorRequired: "Garant requis",
                guarantorIncomeMultiple: "Revenus ≥ {{multiple}} fois le loyer",
                acceptedTenantTypes: "Profils de locataires acceptés",
                howToProve: "Comment le prouver",
                identityMedium: "Identité contrôlée par Roomivo — niveau MEDIUM (lecture du document + selfie de vivacité), documents français et internationaux acceptés.",
                solvencyMedium: "Solvabilité contrôlée par l'avis d'imposition 2D-Doc (France) ou par la couverture des fonds (international) — niveau MEDIUM.",
                guarantorMedium: "Certificats de garantie (Visale/Garantme) contrôlés — niveau MEDIUM.",
            },
            neighborhoodMap: {
                loading: "Chargement de la carte…",
                searchPlaceholder: "Rechercher une adresse pour calculer…",
                walking: "À pied",
                cycling: "À vélo",
                driving: "En voiture",
                transit: "Transports en commun",
                calculating: "Calcul en cours…",
                searchError: "Impossible de calculer un itinéraire vers cette adresse.",
                nearestStop: "Arrêt le plus proche : {{stop}}",
                stopsListed: "Les arrêts proches sont indiqués plus haut. Les distances s'affichent quand le propriétaire vous accepte.",
                noStopsFound: "Aucun arrêt à proximité enregistré pour ce bien.",
            },
//             energyTitle: "Intelligence Énergétique",
            share: {
                copied: "Lien copié dans le presse-papiers"
            },
//             actions: {
//                 back: "Retour aux annonces",
//                 edit: "Configurer",
//                 publishing: "Publication...",
//                 publish: "Publier l'annonce",
//                 delete: "Supprimer le bien",
//                 deleteConfirm: "Êtes-vous sûr de vouloir supprimer ce bien ? Cette action est irréversible.",
//                 apply: "Postuler",
//                 message: "Contacter le bailleur"
//             },
//             status: {
//                 published: "Marché Actif",
//                 draft: "Protocole Brouillon",
//                 available: "Disponible le",
//                 notPublishedNotice: "Ce bien est actuellement un brouillon et n'est pas visible par les locataires.",
//                 stats: "Statistiques de l'annonce",
//                 views: "Vues totales",
//                 listed: "Mis en ligne le",
//                 publishedAt: "Publié le"
//             },
//             apply: {
//                 title: "Protocole de Candidature",
//                 desc: "Présentez-vous au bailleur. Une lettre de motivation personnalisée augmente vos chances de 60%.",
//                 placeholder: "Décrivez votre profil, votre style de vie et la durée souhaitée...",
//                 cancel: "Avorter",
//                 send: "Envoyer la candidature",
//                 sending: "Envoi en cours...",
//                 success: "Candidature envoyée avec succès !",
//                 error: "Échec de l'envoi de la candidature"
//             }
        },
        "dossier": {
                "hub": {
                    "title": "Mon Dossier de Confiance",
                    "subtitle": "Votre passeport locatif contrôlé",
                    "desc": "Compilez vos attestations contrôlées en un document sécurisé et partageable.",
                    "compileBtn": "Générer mon dossier",
                    "compiling": "Génération en cours…",
                    "shareTitle": "Partager avec un propriétaire",
                    "shareDesc": "Créez un lien sécurisé et temporaire vers votre dossier. Vous gardez le contrôle.",
                    "generateLinkBtn": "Créer un lien de partage",
                    "generating": "Création…",
                    "copyLinkBtn": "Copier le lien",
                    "copied": "Copié !",
                    "empty": "Vous n'avez pas encore généré de dossier.",
                    "viewBtn": "Voir le PDF",
                    "shareSuccess": "Lien copié dans le presse-papiers",
                    "shareError": "Impossible de créer le lien"
                },
                "viewer": {
                    "title": "Dossier de confiance",
                    "desc": "Ce document résume les contrôles faits par Roomivo. Il montre des résultats, jamais les papiers derrière.",
                    "expired": "Ce lien a expiré.",
                    "notFound": "Dossier introuvable, ou vous n'y avez pas accès.",
                    "downloadBtn": "Télécharger le PDF"
                },
                "category": {
                        "identity": "Identité",
                        "address": "Adresse",
                        "status": "Statut",
                        "income": "Revenus",
                        "guarantor": "Garant (le cas échéant)"
                },
                "item": {
                        "identity": "Pièce d'identité (CNI, Passeport)",
                        "proof_of_address": "Justificatif de domicile (< 3 mois)",
                        "student_card": "Carte étudiante / Certificat de scolarité",
                        "employer_certificate": "Attestation employeur / Contrat",
                        "pays_slip": "3 derniers bulletins de paie",
                        "scholarship_proof": "Avis de bourse",
                        "tax_notice": "Dernier avis d'imposition",
                        "guarantor_identity": "Pièce d'identité du garant",
                        "guarantor_proof_address": "Justificatif de domicile du garant",
                        "guarantor_activity": "Justificatif d'activité du garant",
                        "guarantor_income": "Justificatif de revenus du garant (> 3 fois le loyer)"
                },
                "doc_types": {
                    "identity": "Carte d'identité / Passeport",
                    "proof_of_address": "Justificatif de domicile (quittance, facture)",
                    "student_card": "Carte étudiante / Certificat de scolarité",
                    "employer_certificate": "Attestation employeur",
                    "pays_slip": "3 derniers bulletins de salaire",
                    "scholarship_proof": "Attestation de bourse",
                    "tax_notice": "Dernier avis d'imposition",
                    "kbis": "Extrait Kbis",
                    "accounting_balance": "Bilan comptable / Attestation de l'expert-comptable",
                    "pension_proof": "Attestation de pension",
                    "activity_proof": "Justificatif d'activité professionnelle",
                    "income_proof": "Justificatif de revenus",
                    "visale_certificate": "Visa / attestation Visale",
                    "garantme_certificate": "Certificat GarantMe",
                    "guarantor_identity": "Garant : pièce d'identité",
                    "guarantor_proof_address": "Garant : justificatif de domicile",
                    "guarantor_activity": "Garant : justificatif d'activité",
                    "guarantor_income": "Garant : justificatif de revenus",
                    "taxe_fonciere": "Taxe foncière",
                    "rib": "Relevé d'identité bancaire (RIB)",
                    "carte_pro": "Carte professionnelle",
                    "financial_guarantee": "Garantie financière"
                },
                "error": {
                        "loading": "Erreur lors du chargement des documents",
                        "upload": "L'envoi a échoué"
                },
                "success": {
                        "upload": "Document ajouté !"
                },
                "loading": "Chargement du dossier…",
                "title": "Mon dossier de location",
                "subtitle": "Conforme à la réglementation. Un dossier complet aide votre candidature.",
                "status": {
                        "received": "Reçu",
                        "missing": "Manquant"
                },
                "action": {
                        "uploading": "Envoi en cours…",
                        "add": "Ajouter"
                },
                "prohibited": {
                        "title": "Documents interdits (à ne jamais fournir) :",
                        "item1": "Carte Vitale",
                        "item2": "Relevés de compte bancaire",
                        "item3": "Autorisation de prélèvement (avant signature du bail)",
                        "item4": "Dossier médical / Casier judiciaire",
                        "item5": "Chèque de réservation"
                }
        },
        "cameraCapture": {
                "accessDenied": "Accès à la caméra refusé. Autorisez-le pour vérifier votre identité.",
                "title": "Capturer une pièce d'identité",
                "liveCaptureTitle": "Capture de document en direct",
                "liveCaptureDesc": "Par sécurité, nous exigeons une photo en direct de votre pièce d'identité.",
                "liveCaptureTip": "Cadrez bien votre document et vérifiez que tout le texte est lisible.",
                "openCamera": "Ouvrir la caméra",
                "cancel": "Annuler",
                "captureButton": "Prendre la photo",
                "frameTip": "Astuce : vérifiez que votre document est bien éclairé et que ses quatre coins sont dans le cadre bleu."
        },
        "conversation": {
            noSubject: "Conversation",
                "notFound": "Conversation introuvable",
                "archiveButton": "Archiver",
                "landlord": "Propriétaire",
                "tenant": "Locataire",
                "viewProperty": "Voir le bien →",
                "downloadLease": "Télécharger le bail",
                "writeMessage": "Écrire un message…",
                "archivedNotice": "Cette conversation est archivée"
        },
        "lease": {
                "meuble": {
                        "name": "Bail meublé",
                        "desc": "Bail classique pour un logement meublé",
                        "duration": "1 an (renouvelable)",
                        "tenantNotice": "1 mois",
                        "landlordNotice": "3 mois",
                        "depositInfo": "2 mois max"
                },
                "vide": {
                        "name": "Bail vide",
                        "desc": "Bail pour un logement non meublé",
                        "duration": "3 ans (renouvelable)",
                        "tenantNotice": "3 mois",
                        "landlordNotice": "6 mois",
                        "depositInfo": "1 mois max"
                },
                "mobilite": {
                        "name": "Bail mobilité",
                        "desc": "Courte durée (étudiants, stagiaires, mutation)",
                        "duration": "1 à 10 mois (non renouvelable)",
                        "tenantNotice": "1 mois",
                        "landlordNotice": "Non applicable",
                        "depositInfo": "Interdit"
                },
                "etudiant": {
                        "name": "Bail étudiant",
                        "desc": "Réservé aux étudiants",
                        "duration": "9 mois (non renouvelable)",
                        "tenantNotice": "1 mois",
                        "landlordNotice": "Non applicable",
                        "depositInfo": "2 mois max"
                },
                "error": {
                        "missingFields": "Remplissez tous les champs obligatoires",
                        "generationFailed": "Erreur lors de la génération du bail",
                        "applicationInvalid": "Cette candidature n'est pas valide ou n'a pas été acceptée.",
                        "onlyApprovedCandidates": "Seule une candidature acceptée peut donner lieu à un bail.",
                        "back": "Retour aux candidatures",
                        "setupTitle": "Paramètres du bail",
                        "startDatePast": "La date d'effet ne peut pas être dans le passé.",
                        "rentPositive": "Le loyer doit être supérieur à 0 €.",
                        "chargesNegative": "Les charges ne peuvent pas être négatives.",
                        "depositUnfurnished": "Bail vide : le dépôt de garantie est plafonné à un mois de loyer hors charges.",
                        "depositFurnished": "Bail meublé : le dépôt de garantie est plafonné à deux mois de loyer hors charges.",
                        "depositMobilite": "Un bail mobilité ne peut pas prévoir de dépôt de garantie.",
                        "durationMobilite": "Un bail mobilité dure de 1 à 10 mois."
                },
                "title": "Générer un bail",
                "leaseType": "Type de bail",
                "duration": "Durée",
                "deposit": "Dépôt de garantie",
                "tenantNotice": "Préavis locataire",
                "landlordNotice": "Préavis propriétaire",
                "mobiliteDuration": "Durée (1 à 10 mois)",
                "tenantEmail": "E-mail du locataire",
                "startDate": "Date de début du bail",
                "financialConditions": "Conditions financières",
                "benefits": "Allocations sociales / familiales",
                "pension": "Justificatif de pension",
                "payslip": "3 derniers bulletins de salaire",
                "bank_statement": "3 derniers relevés bancaires",
                "professional_card": "Carte professionnelle / Justificatif d'identité",
                "monthlyRent": "Loyer mensuel",
                "charges": "Charges",
                "securityDeposit": "Dépôt de garantie",
                "generating": "Génération…",
                "generateButton": "Générer le contrat de bail",
                "success": "Bail généré !",
                "saved": "Bail enregistré !",
                "successDesc": "Le contrat inclut toutes les clauses obligatoires : préavis, conditions de fin de bail, dépôt de garantie, obligations, état des lieux et clause résolutoire.",
                "downloadPdf": "Télécharger le PDF",
                "preview": "Aperçu du bail",
                "propertySummary": "Résumé du bien",
                "address": "Adresse",
                "alurCompliance": "Indice IRL : conformité loi ALUR activée",
                "contractPreview": "Aperçu du contrat de bail",
                "clickPreview": "Cliquez sur Aperçu pour générer le contrat",
                "alurNote": "Le document respecte strictement la loi ALUR.",
                "steps": {
                        "configuration": "Configuration",
                        "financials": "Finances",
                        "review": "Récapitulatif"
                },
                "wizard": {
                        "title": "Nouveau bail",
                        "subtitle": "Des contrats conformes, générés en un instant",
                        "generalInfo": "Infos générales",
                        "assetSelection": "Choix du bien",
                        "chooseProperty": "-- Choisir le bien --",
                        "approvedCandidate": "Candidat accepté",
                        "selectPropertyFirst": "-- Sélectionnez d'abord le bien --",
                        "noApprovedCandidates": "Aucun candidat approuvé",
                        "selectTenant": "-- Choisir le locataire --",
                        "protocolType": "Type de contrat",
                        "effectiveDate": "Date d'effet",
                        "duration": "Durée (mois)",
                        "nextStage": "Étape suivante",
                        "financialTerms": "Conditions financières",
                        "netRent": "Loyer hors charges (€)",
                        "charges": "Charges (€)",
                        "deposit": "Dépôt de garantie (€)",
                        "guarantorProtocol": "Garant",
                        "guarantorFullName": "Nom complet du garant",
                        "guarantorNote": "Facultatif : laissez vide si aucun garant n'est demandé.",
                        "lessorSignature": "Signature du bailleur",
                        "signatureSubtitle": "Validation numérique de l'authenticité du bail",
                        "clearSignature": "Effacer la signature",
                        "goBack": "Retour",
                        "generateProtocol": "Générer le contrat",
                        "processing": "Génération…",
                        "previewTitle": "Aperçu du contrat",
                        "modify": "Modifier",
                        "print": "Imprimer",
                        "finalize": "Finaliser le contrat"
                }
        },
        "docs": {
                "student_id": "Carte étudiante / Certificat de scolarité",
                "internship_contract": "Convention de stage",
                "scholarship": "Avis de bourse",
                "caf": "Simulation d'aide au logement (CAF/MSA)",
                "kbis": "Extrait Kbis (moins de 3 mois)",
                "tax_return": "Dernier avis d'imposition",
                "accounting": "Dernier bilan comptable",
                "benefits": "Prestations sociales / familiales",
                "pension": "Justificatif de retraite",
                "payslip": "3 derniers bulletins de paie",
                "bank_statement": "3 derniers relevés bancaires",
                "professional_card": "Carte professionnelle / Justificatif d'identité",
                "contract": "Contrat de travail / Attestation employeur",
                "passport": "Passeport",
                "id_card": "Carte nationale d'identité",
                "residence_permit": "Titre de séjour",
                "drivers_license": "Permis de conduire",
                "visale": "Certificat de garantie Visale",
                "garantme": "Certificat Garantme",
                "bank_funds": "Certificat de blocage de fonds bancaires",
                "employer_cert": "Attestation employeur / Promesse d'embauche",
                "foreign_tax": "Avis d'imposition étranger",
                "property_deed": "Titre de propriété",
                "property_tax_notice": "Avis de taxe foncière",
                "company_kbis": "Extrait Kbis (bailleur professionnel)",
                "management_mandate": "Mandat de gestion (agences)"
        },
        report: {
            link: "Signaler cette annonce",
            title: "Signaler une annonce",
            listing: "Annonce",
            missingListing: "Aucune annonce sélectionnée. Ouvrez l'annonce et utilisez « Signaler cette annonce ».",
            reasonLabel: "Quel est le problème ?",
            reasons: {
                discrimination: "Discrimination",
                scam: "Arnaque ou fraude",
                misleading: "Annonce trompeuse",
                unsafe_housing: "Logement indécent ou dangereux",
                other_illegal: "Autre contenu illicite",
            },
            hints: {
                discrimination: "Refuse ou favorise des personnes en raison de leur origine, nationalité, sexe, religion, handicap ou d'un autre critère protégé par la loi.",
                scam: "Par exemple un faux propriétaire qui demande un dépôt avant toute visite.",
                misleading: "Photos, prix ou description qui ne correspondent pas au logement.",
                unsafe_housing: "Par exemple un logement qui ne respecte pas les critères légaux de décence.",
                other_illegal: "Tout autre contenu que vous pensez contraire à la loi.",
            },
            explanationLabel: "Expliquez pourquoi cette annonce est illicite ou enfreint les règles",
            explanationHint: "Citez les mots ou décrivez ce que vous avez vu. 20 caractères au minimum.",
            nameLabel: "Votre nom",
            emailLabel: "Votre e-mail",
            goodFaith: "Je déclare de bonne foi que les informations de ce signalement sont exactes et complètes.",
            howItWorks: "Une personne lit chaque signalement ; aucun outil automatisé ne décide. Nous vous envoyons un accusé de réception maintenant, puis la décision. Nous n'indiquons pas au propriétaire qui a signalé l'annonce.",
            privacyNote: "Votre nom et votre e-mail servent uniquement à vous envoyer l'accusé de réception et la décision, et sont effacés une fois la décision envoyée.",
            submit: "Envoyer le signalement",
            sending: "Envoi…",
            doneTitle: "Signalement envoyé",
            doneBody: "Merci. Un accusé de réception vous a été envoyé par e-mail. Référence : {{ref}}",
            backToListing: "Retour à l'annonce",
            errors: {
                notFound: "Cette annonce n'est pas publiée et ne peut donc pas être signalée ici. Écrivez plutôt à contact@roomivo.eu.",
                tooMany: "Trop de signalements depuis cette connexion. Réessayez dans une heure, ou écrivez à contact@roomivo.eu.",
                invalid: "Vérifiez le formulaire : choisissez un motif, expliquez en 20 caractères au moins, indiquez votre nom et un e-mail valide, et cochez la case.",
                generic: "Le signalement n'a pas pu être envoyé. Réessayez, ou écrivez à contact@roomivo.eu.",
            },
        },
        reportsAdmin: {
            title: "Signalements",
            empty: "Aucun signalement.",
            forbidden: "Réservé aux administrateurs.",
            loadError: "Les signalements n'ont pas pu être chargés.",
            status: {
                received: "À examiner",
                upheld: "Retenu",
                rejected: "Rejeté",
                reversed: "Annulé",
            },
            receivedOn: "Reçu le {{date}}",
            decidedOn: "Décidé le {{date}}",
            reporter: "Auteur du signalement",
            reporterErased: "Effacé après la décision",
            openListing: "Voir l'annonce",
            decisionReason: "Motif envoyé à l'auteur du signalement et au propriétaire (20 caractères au minimum)",
            ground: "Fondement",
            groundIllegal: "Contenu illicite",
            groundTerms: "Contraire aux conditions d'utilisation",
            uphold: "Retenir : retirer l'annonce",
            reject: "Rejeter : garder l'annonce",
            reverse: "Annuler après contestation du propriétaire",
            saved: "Décision enregistrée ; les e-mails ont été envoyés.",
            saveError: "La décision n'a pas pu être enregistrée.",
        },
        questionBox: {
            title: "Une question sur ce logement ?",
            placeholder: "Posez votre question, par exemple : y a-t-il un lave-vaisselle ?",
            matchedTitle: "Déjà répondu par le propriétaire",
            notCovered: "Ce n'est pas ce que vous cherchiez ? Demandez au propriétaire.",
            ask: "Demander au propriétaire",
            sending: "Envoi…",
            privacy: "Votre question est envoyée au propriétaire en privé. La réponse arrive dans votre messagerie.",
            sent: "Envoyée au propriétaire.",
            openConversation: "Ouvrir la conversation",
            whoMayRent: "Inutile de poser cette question. Un propriétaire ne peut refuser personne en raison de son origine, de sa nationalité, de sa religion, de son sexe, de sa situation de famille, de son handicap, de son âge ou de tout autre critère protégé par la loi. Interrogez-le plutôt sur le logement lui-même, par exemple les escaliers ou l'ascenseur. Si l'on vous refuse pour l'une de ces raisons, signalez l'annonce.",
            errors: {
                tooMany: "Vous avez envoyé cinq questions sur ce logement aujourd'hui. Les réponses du propriétaire arriveront dans votre messagerie.",
                failed: "La question n'a pas pu être envoyée. Réessayez.",
            },
        },
        walkthrough: {
            spaces: {
                kitchen: "Cuisine",
                bathroom: "Salle de bain",
                living: "Séjour",
                home: "Tout le logement",
                bedroom: "Chambre",
                bedroomNumbered: "Chambre {{n}}",
            },
            items: {
                hob: "Plaques de cuisson",
                oven: "Four",
                microwave: "Micro-ondes",
                fridge_freezer: "Réfrigérateur avec congélateur ou compartiment à -6 °C ou moins",
                plates_glasses: "Vaisselle et couverts",
                pans_utensils: "Casseroles et ustensiles",
                dishwasher: "Lave-vaisselle",
                bed_bedding: "Lit avec couette ou couverture",
                curtains_shutters: "Rideaux, stores ou volets",
                desk: "Bureau",
                wardrobe: "Armoire",
                table_chairs: "Table et chaises",
                sofa: "Canapé",
                tv: "Télévision",
                shower_bath: "Douche ou baignoire",
                washing_machine: "Lave-linge",
                internet: "Internet",
                lights: "Luminaires dans chaque pièce",
                storage_shelves: "Étagères de rangement",
                cleaning_equipment: "Matériel de ménage",
            },
            states: {
                working: "En état de marche",
                not_working: "En panne",
                absent: "Il n'y en a pas",
                present: "Il y en a",
            },
            yes: "Oui",
            no: "Non",
            progress: "{{done}} sur {{total}} renseignés",
            panel: {
                title: "Bon à savoir",
                source: "Réponses du propriétaire, mises à jour le {{date}}",
                line: "{{item}} : {{state}}",
            },
            flatmates: {
                title: "Qui habite ici",
                countQuestion: "Combien de colocataires vivent ici ?",
                occupationQuestion: "Ils sont",
                smokingQuestion: "Fume-t-on dans le logement ?",
                petsQuestion: "Des animaux dans le logement ?",
                countZero: "Aucun colocataire",
                countOne: "1 colocataire",
                count: "{{count}} colocataires",
                occupation: {
                    students: "Étudiants",
                    working: "Actifs",
                    both: "Étudiants et actifs",
                },
                smokingYes: "On fume dans le logement",
                smokingNo: "On ne fume pas dans le logement",
                petsYes: "Animaux dans le logement",
                petsNo: "Pas d'animaux dans le logement",
            },
            capture: {
                title: "Réponses rapides",
                body: "Les étudiants posent souvent les mêmes questions sur un logement. Répondez une fois ici, pièce par pièce : l'annonce affichera vos réponses.",
                open: "Répondre aux questions",
                pick: "Choisissez un espace. Laissez une ligne vide si elle ne s'applique pas.",
                save: "Enregistrer",
                saved: "Réponses enregistrées",
                savedOffline: "Enregistré sur ce téléphone. L'envoi se fera dès que la connexion le permettra.",
                cannotStore: "Envoi impossible, et ce téléphone ne peut pas garder les réponses. Veuillez réessayer quand la connexion sera revenue.",
                notAccepted: "Ces réponses n'ont pas été acceptées. Veuillez répondre à nouveau : {{spaces}}",
                waiting: "Réponses en attente d'envoi : {{count}}",
                sendNow: "Envoyer maintenant",
                linkExpired: "Réponses gardées sur ce téléphone et non envoyées : {{count}}. Veuillez les saisir à nouveau depuis un nouveau lien ou sur la page de modification de votre annonce.",
                saveError: "Enregistrement impossible. Veuillez réessayer.",
                back: "Retour",
                backToPhotos: "Retour aux photos",
            },
            legal: {
                literie: "Literie avec couette ou couverture",
                occultation_chambres: "Rideaux, stores ou volets dans les chambres",
                plaques_cuisson: "Plaques de cuisson",
                four_ou_micro_ondes: "Four ou micro-ondes",
                refrigerateur_congelateur: "Réfrigérateur avec congélateur ou compartiment à -6 °C ou moins",
                vaisselle: "Vaisselle et couverts",
                ustensiles_cuisine: "Ustensiles de cuisine",
                table_et_sieges: "Table et sièges",
                etageres_rangement: "Étagères de rangement",
                luminaires: "Luminaires",
                materiel_entretien: "Matériel d'entretien ménager",
            },
            furnished: {
                public: "Proposé meublé par le propriétaire, qui a indiqué ces éléments obligatoires comme absents ou hors d'usage : {{items}}. Tant qu'ils ne sont pas là, le logement n'apparaît pas comme meublé.",
                ownerMissing: "Votre annonce n'apparaît pas comme meublée. Cette décision est automatique et repose sur vos propres réponses : vous avez indiqué {{items}} comme absents ou hors d'usage (conditions d'utilisation, section 4). Mettez vos réponses à jour quand ils seront là, ou proposez le logement non meublé (le dépôt de garantie est alors limité à un mois de loyer). Vous n'êtes pas d'accord ? Écrivez-nous depuis la page d'aide.",
                ownerUnanswered: "Un logement meublé doit comporter onze catégories d'éléments. Pas encore renseigné : {{items}}. Répondez pour que les étudiants sachent ce qu'il y a.",
                ownerAction: "Mettre à jour les réponses",
                publicUnanswered: "Le propriétaire n'a pas encore indiqué si ces éléments, obligatoires dans un logement meublé, sont présents : {{items}}.",
                publicNoneAnswered: "Le propriétaire n'a pas encore répondu aux questions sur le mobilier qu'un logement meublé doit comporter.",
            },
            editor: {
                title: "Réponses rapides pour les étudiants",
                hint: "Les étudiants posent souvent les mêmes questions sur un logement. Répondez une fois : l'annonce affichera vos réponses. Laissez une ligne vide si elle ne s'applique pas.",
            },
        },
        search: {
            discovery: "À découvrir",
            subtitle: "Trouvez votre futur chez-vous",
            welcome_user: "Votre futur chez-vous, {{name}}",
            resultsNone: "Aucune annonce trouvée.",
            resultsOne: "1 annonce trouvée.",
            resultsCount: "{{count}} annonces trouvées.",
            smart: {
                bedrooms: "Chambres : {{count}}+",
                bathrooms: "Salles de bain : {{count}}+",
                budget: "Jusqu'à {{amount}} €",
                from: "Dès {{month}}",
                months: "Séjour de {{count}} mois ou plus",
                remove: "Retirer le filtre",
                retry: "Réessayer"
            },
            loadMore: "Voir plus d'annonces",
            sort: {
                label: "Trier par",
                newest: "Plus récentes",
                priceAsc: "Prix croissant",
                priceDesc: "Prix décroissant",
                sizeDesc: "Plus grande surface"
            },
            filters: {
                furnishedStated: "Meublé (déclaré par le propriétaire)",
                location: "Localisation",
                locationPlaceholder: "Où voulez-vous vivre ?",
                budget: "Budget",
                budgetCharges: "charges comprises",
                noLimit: "Sans limite",
                furnished: "Meublé",
                colocation: "Colocation",
                caf: "Éligible CAF",
                searchButton: "Rechercher",
                resetExploration: "Réinitialiser l'exploration",
                clearAll: "Effacer les filtres",
                highMatch: "Très compatible",
                verified: "Contrôlé",
                allTypes: "Tous les types",
                wishlist: "Favoris"
            },
            property: {
                mo: "/ mois",
                furnished: "Meublé haut de gamme",
                viewDetails: "Voir"
            },
            status: {
                loading: "Chargement des annonces…",
                error: "Impossible de charger les annonces.",
                noResults: "Aucune annonce trouvée",
                noResultsDesc: "Aucune annonce ne correspond à ces filtres. Modifiez-les ou effacez-les pour en voir davantage."
            },
            detail: {
                matrix: {
                    surface: "Surface habitable",
                    bedrooms: "Chambres",
                    bathrooms: "Salles de bain",
                    floor: "Étage"
                }
            }
        },
        legal: {
            nav: {
                label: "Pages légales",
                privacy: "Confidentialité",
                terms: "CGU",
                cgv: "CGV",
                cookies: "Cookies",
                gdpr: "Vos droits RGPD",
                notice: "Mentions légales",
            },
            terms: {
                title: 'Conditions d\'utilisation',
                subtitle: 'Conditions Générales d\'Utilisation (CGU)',
                description: 'En utilisant Roomivo, vous acceptez ces conditions.',
                sections: {
                    service: {
                        title: '1. Description du Service',
                        content: 'Roomivo est une plateforme technologique sur laquelle les propriétaires publient des annonces et les locataires candidatent. Elle fournit des outils pour vérifier des documents d\'identité et de revenus, générer un bail à partir du modèle officiel et le signer électroniquement. Roomivo n\'est pas une agence immobilière et n\'agit pour le compte d\'aucune des parties.'
                    },
                    obligations: {
                        title: '2. Obligations de l\'Utilisateur',
                        content: 'Les utilisateurs doivent fournir des informations exactes. La falsification ou les documents trompeurs entraînent la résiliation immédiate du compte. Vous êtes responsable de la sécurité de votre compte.'
                    },
                    fraud: {
                        title: '3. Prévention de la Fraude',
                        content: 'Les vérifications d\'identité et de revenus sont automatisées : un programme lit le document que vous déposez et donne un résultat avec son niveau de confiance. Il est interdit de déposer un document falsifié ou appartenant à une autre personne ; le compte est alors fermé et les faits peuvent être signalés aux autorités.'
                    },
                    listings: {
                        title: '4. Annonces et déclarations des propriétaires',
                        content: "Les annonces, y compris les réponses sur le logement (mobilier, équipements, occupants), sont des déclarations du propriétaire : Roomivo ne les vérifie pas. La mention « meublé » reflète les réponses du propriétaire, et non une inspection. Roomivo applique cette règle automatiquement : une annonce n'apparaît comme meublée que tant que son propriétaire n'a indiqué comme absent ou hors d'usage aucun élément que la loi exige dans un logement meublé (décret n° 2015-981) ; dans le cas contraire, elle reste publiée, sans cette mention, et le propriétaire en est informé avec la raison. Une annonce ne doit refuser ni favoriser personne en raison de son origine, de sa nationalité, de son sexe, de sa religion, de son handicap ou de tout autre critère protégé par l'article 225-1 du Code pénal. Chacun peut signaler une annonce avec le lien « Signaler cette annonce » qui y figure. Une personne lit chaque signalement ; une annonce jugée illicite ou contraire aux présentes conditions est retirée, et son propriétaire est informé de la raison et de la manière de contester la décision. Pour contester toute décision, y compris sur la mention « meublé », écrivez à contact@roomivo.eu."
                    },
                    liability: {
                        title: '5. Limitation de Responsabilité',
                        content: 'Les décisions de location incombent exclusivement aux parties concernées. Roomivo n\'est pas responsable des issues de transactions ou des litiges.'
                    }
                },
                lastUpdated: 'Dernière mise à jour : Octobre 2026'
            },
            privacy: {
                title: "Confidentialité",
                subtitle: "Données personnelles",
                description: "Ce que Roomivo collecte à votre sujet, pourquoi, qui le reçoit, combien de temps c'est conservé, et vos droits.",
                lastUpdated: "Dernière mise à jour : décembre 2026",
                sections: {
                    controller: {
                        title: "1. Responsable du traitement",
                        content: "Le responsable du traitement de vos données personnelles est Roomivo Technologies Private Limited, société de droit indien (CIN U58200PY2026PTC009828), dont les coordonnées figurent dans les mentions légales. Ses fondateurs exploitent le service depuis la France. Pour toute question sur vos données, écrivez à contact@roomivo.eu. Roomivo n'a pas désigné de délégué à la protection des données.",
                    },
                    data: {
                        title: "2. Ce que nous collectons",
                        content: "Compte : votre adresse e-mail, votre nom, votre numéro de téléphone si vous le donnez, votre mot de passe (conservé uniquement sous forme d'empreinte) ou votre identifiant de connexion Google, votre rôle et vos réglages.\n\nAnnonces : l'adresse, la description, les photos et vidéos, les réponses sur le logement et, lorsque le logement est filmé avec la page de capture sur téléphone, l'endroit où chaque photo a été prise.\n\nVérifications que vous choisissez de lancer : la pièce d'identité et le selfie que vous envoyez (la comparaison de votre visage avec la pièce utilise des données biométriques), avis d'imposition, bulletins de salaire ou relevés bancaires, documents du garant et, pour les propriétaires, documents relatifs au bien.\n\nUtilisation du service : candidatures, messages, réservations de visites, baux et leurs signatures, états des lieux et litiges.\n\nDonnées techniques : votre adresse IP, utilisée pour limiter les abus, et les rapports d'erreur lorsqu'un problème survient.",
                    },
                    purposes: {
                        title: "3. Pourquoi, et sur quelle base légale",
                        content: "Pour gérer votre compte, publier des annonces, envoyer des candidatures et des messages, réserver des visites et signer des baux : le contrat entre vous et Roomivo (RGPD, art. 6, 1, b).\n\nPour effectuer les vérifications que vous demandez et en afficher le résultat : le même contrat. La comparaison de votre visage avec votre pièce d'identité n'est faite qu'avec votre consentement explicite (art. 9, 2, a), que vous pouvez retirer à tout moment ; ce retrait ne remet pas en cause les vérifications déjà faites.\n\nPour prévenir la fraude et les abus, sécuriser le service et corriger les erreurs : notre intérêt légitime (art. 6, 1, f).\n\nPour traiter les signalements de contenus illicites et répondre aux autorités : nos obligations légales (art. 6, 1, c), notamment celles du règlement européen sur les services numériques.\n\nNous ne vendons pas vos données et ne les utilisons pas à des fins publicitaires.",
                    },
                    recipients: {
                        title: "4. Qui les reçoit",
                        content: "L'autre partie voit ce que vous partagez avec elle : un propriétaire voit les candidatures qui lui sont envoyées et les résultats des vérifications du candidat ; un candidat voit l'annonce.\n\nDes prestataires traitent des données pour nous, uniquement sur nos instructions : Render (hébergement de l'application, Francfort), Upstash (cache temporaire, UE), Cloudflare R2 (stockage des fichiers), Google (analyse des documents avec Gemini, et connexion Google si vous l'utilisez), Resend (e-mails), Sentry (rapports d'erreur) et OpenRouteService (temps de trajet, à partir de la seule localisation de l'annonce).",
                    },
                    transfers: {
                        title: "5. Transferts hors de l'UE",
                        content: "Plusieurs de ces prestataires sont des sociétés établies aux États-Unis, et Google peut traiter des documents hors de l'UE. Ces transferts reposent sur la décision d'adéquation de la Commission européenne relative au cadre de protection des données UE-États-Unis lorsque le prestataire y est certifié, et à défaut sur les clauses contractuelles types de la Commission.",
                    },
                    retention: {
                        title: "6. Durées de conservation",
                        content: "Pièce d'identité et selfie : supprimés dès la fin de la vérification. Si une vérification est interrompue avant sa fin, le fichier est supprimé automatiquement dans un délai de deux heures.\n\nAvis d'imposition, bulletins de salaire et relevés bancaires envoyés pour une vérification de solvabilité : lus, non stockés ; seul le résultat est conservé.\n\nRésultats des vérifications : tant que votre compte est ouvert. Une preuve partageable expire à la date qu'elle indique (30 jours par défaut).\n\nPapiers du garant : lus, non stockés. Ce que nous avons lu est conservé chiffré jusqu'à ce que tous les papiers soient là, 30 jours au maximum. Ensuite, nous ne conservons que le revenu mensuel du garant, chiffré, jusqu'à ce que vous supprimiez le garant ou votre compte.\n\nDocuments que vous ajoutez à votre dossier locatif : jusqu'à ce que vous les supprimiez, ou supprimiez votre compte.\n\nAnnonces, photos, candidatures, messages, visites et baux : tant que votre compte est ouvert. Les candidatures refusées ou retirées sont supprimées 30 jours après leur dernière modification.\n\nSignalements de contenus illicites : le nom et l'e-mail de l'auteur du signalement sont effacés dès que la décision lui a été envoyée ; le signalement lui-même est conservé.\n\nLorsque vous supprimez votre compte, nous effaçons votre profil, vos documents et les résultats de vos vérifications. Ce que vous avez envoyé à d'autres personnes (messages, candidatures, baux signés) reste chez elles, sans lien avec votre nom.",
                    },
                    automated: {
                        title: "7. Vérifications automatisées",
                        content: "Les vérifications d'identité et de solvabilité sont automatisées : un programme lit le document et donne un résultat avec son niveau de confiance. La mention « meublé » est elle aussi appliquée automatiquement à partir des réponses du propriétaire. Roomivo ne prend aucune décision sur votre location ; c'est le propriétaire qui décide. Vous pouvez demander qu'une personne examine tout résultat automatisé en écrivant à contact@roomivo.eu.",
                    },
                    rights: {
                        title: "8. Vos droits",
                        content: "Vous pouvez accéder à vos données, les rectifier, les supprimer, en recevoir une copie, en limiter l'utilisation ou vous y opposer, et retirer un consentement à tout moment. La plupart de ces actions sont disponibles dans les réglages de votre compte ; sinon, écrivez à contact@roomivo.eu. Nous répondons dans un délai d'un mois.\n\nSi vous estimez que vos droits n'ont pas été respectés, vous pouvez adresser une réclamation à la CNIL (Commission nationale de l'informatique et des libertés), 3 place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, www.cnil.fr.",
                    },
                    security: {
                        title: "9. Sécurité",
                        content: "Les connexions sont chiffrées (TLS). Les données d'identité, d'emploi, de revenus, de propriété et de garant sont chiffrées dans la base de données.",
                    },
                },
            },
            notice: {
                title: 'Mentions légales',
                subtitle: 'Conformité Administrative',
                editor: {
                    title: 'Éditeur du Site',
                    company: 'Roomivo Technologies Private Limited',
                    form: 'Société de droit indien (private company limited by shares, Companies Act 2013)',
                    capital: 'CIN U58200PY2026PTC009828 (registre des sociétés, Inde). Pas de SIRET en France.',
                    hq: 'Contact : contact@roomivo.eu',
                    note: 'Roomivo est animé par ses fondateurs, étudiants-entrepreneurs (Statut National Étudiant-Entrepreneur), incubés par Audencia Pôle Entrepreneuriat et PÉPITE Pays de la Loire (Ministère de l\'Enseignement supérieur et de la Recherche).',
                    labels: {
                        company: 'Éditeur',
                        form: 'Statut Juridique',
                        capital: 'Immatriculation',
                        hq: 'Contact',
                        director: "Directeur de la publication",
                        address: "Siège social",
                        phone: "Téléphone"
                    }
                },
                contactPoints: {
                    title: "Points de contact (règlement sur les services numériques)",
                    content: "Les autorités des États membres de l'UE, la Commission européenne et le comité européen des services numériques peuvent joindre Roomivo à l'adresse contact@roomivo.eu (article 11 du règlement (UE) 2022/2065). Les utilisateurs peuvent écrire à la même adresse (article 12). Nous répondons en français ou en anglais. Pour signaler une annonce illicite, utilisez « Signaler cette annonce » sur la page de l'annonce.",
                },
                infrastructure: {
                    title: 'Infrastructure',
                    frontend: {
                        title: 'Hébergeur',
                        company: 'Render Services, Inc.',
                        address: '525 Brannan Street, Suite 300, San Francisco, CA 94107, USA'
                    },
                    backend: {
                        title: 'Région des Données',
                        company: 'Calcul & cache UE — Francfort, Allemagne (Render, Upstash UE)',
                        address: 'Les serveurs applicatifs (Render) et le cache temporaire (Upstash) sont situés à Francfort, en Allemagne. Les fichiers sont stockés chez Cloudflare R2. L\'analyse des documents recourt à Google, qui peut traiter des données hors de l\'UE. Le détail figure dans la politique de confidentialité.'
                    }
                }
            },
            gdpr: {
                badge: "Vos données, vos droits",
                rights: {
                    access: {
                        content: "Téléchargez une archive lisible par machine de toutes les données personnelles et preuves de vérification liées à votre compte.",
                        title: "Accès et portabilité",
                    },
                    forgotten: {
                        content: "Suppression définitive de votre compte et de vos dossiers. Des obligations légales de conservation peuvent s'appliquer temporairement aux baux en cours.",
                        title: "Droit à l'effacement",
                    },
                    rectification: {
                        content: "Corrigez à tout moment une information inexacte. Modifier un document peut déclencher une nouvelle vérification.",
                        title: "Rectification",
                    },
                },
                sections: {
                    contact: {
                        content: "La plupart de vos droits s'exercent directement depuis votre tableau de bord. Pour toute autre demande, contactez-nous à l'adresse ci-dessous.",
                        title: "Exercer vos droits",
                    },
                    fundamental: {
                        title: "Vos droits fondamentaux",
                    },
                },
                subtitle: "Vos données de compte sont hébergées dans l'UE. L'analyse des documents s'appuie sur Google Gemini en tant que sous-traitant — nous ne conservons que le résultat de la vérification, jamais vos documents.",
                title: 'Droits RGPD'
            }
        },
        globalFooter: {
            gdpr: "Droits RGPD",
            help: "Aide et assistance",
            rights: "Tous droits réservés.",
            status: "Tous les services fonctionnent"
        },

        disputes: {
            back: "Retour aux incidents",
            title: "Signalements d'incidents",
            subtitle: "Suivez et gérez vos litiges locatifs",
            desc: "Signalez les problèmes du logement",
            report: "Signaler un incident",
            reportToast: "Sélectionnez un bail depuis votre tableau de bord pour signaler un incident",
            noReports: "Aucun signalement",
            noReportsDesc: "Vous n'avez encore signalé aucun incident. Chaque signalement est horodaté : cet historique protège votre dépôt de garantie.",
            evidence: "Preuve",
            responseReceived: "Réponse reçue",
            platformRoleTitle: "Rôle de la plateforme",
            platformRoleDesc: "Roomivo agit comme un facilitateur neutre pour collecter et préserver des preuves horodatées. Nous ne décidons pas qui a raison. Pour vous faire aider gratuitement, adressez-vous à un conciliateur de justice ou à la commission départementale de conciliation (CDC) de votre département.",
            status: {
                open: "Ouvert",
                awaiting_response: "En attente de réponse",
                under_review: "En cours d'examen",
                closed: "Clôturé"
            },
            detail: {
                takePhoto: "Prendre une photo",
                back: "Retour",
                claimed: "réclamé",
                description: "Description",
                reporterEvidence: "Preuves du déclarant",
                addPhoto: "Ajouter une photo",
                saveEvidence: "Enregistrer les preuves",
                accusedResponseTitle: "Réponse de la partie mise en cause",
                accusedResponsePrompt: "Vous avez été désigné comme partie mise en cause. Utilisez cette section pour donner votre version des faits et fournir des contre-preuves.",
                accusedResponsePlaceholder: "Expliquez ce qui s'est passé, de votre point de vue…",
                submitResponse: "Envoyer ma réponse",
                submittedOn: "Envoyé le {{date}}",
                currentStatus: "Statut actuel",
                facilitationTitle: "Facilitation Roomivo",
                facilitationDesc: "Notre équipe suit cet incident pour s'assurer que toutes les preuves sont bien réunies. Nous restons neutres.",
                recommendedAction: "Action recommandée",
                proceedMediation: "Passer à la médiation",
                mediationPlatform: "Service externe de médiation ou de conciliation",
                legalDisclaimerTitle: "Mentions légales",
                legalDisclaimerDesc: "Roomivo facilite la collecte de preuves et la comparaison des états des lieux. La plateforme ne décide pas qui a raison. Selon la loi du 6 juillet 1989 (art. 22), le propriétaire dispose d'un mois après la remise des clés pour restituer le dépôt de garantie, ou de deux mois si l'état des lieux de sortie diffère de celui d'entrée. Les retenues pour usure normale sont interdites.",
                steps: {
                    open: { label: "Signalement déposé", desc: "Horodaté et préservé" },
                    awaiting_response: { label: "Autre partie prévenue", desc: "En attente de contre-preuves" },
                    under_review: { label: "Facilitation", desc: "Examen des deux versions" },
                    closed: { label: "Clôturé", desc: "Processus terminé" }
                }
            },
            incident: {
                messages: {
                    success: "Incident signalé",
                },
                title: "Signaler un incident",
                desc: "Décrivez le problème pour prévenir votre propriétaire et notre équipe de facilitation.",
                lease: "Choisir le bail",
                noLease: "Vous n'avez aucun bail en cours pour signaler un incident.",
                selectLease: "Sélectionnez votre bail",
                category: "Catégorie",
                selectCategory: "Sélectionnez une catégorie",
                categories: {
                    damage: "Dégât dans le logement",
                    appliance: "Panne d'équipement",
                    appliance_failure: "Panne d'équipement",
                    cleaning: "Nettoyage / Hygiène",
                    shared: "Problème dans les parties communes",
                    shared_liability: "Problème dans les parties communes",
                    other: "Autre"
                },
                titleLabel: "Titre du problème",
                titlePlaceholder: "En quelques mots (ex. : chauffage en panne)",
                description: "Description détaillée",
                descPlaceholder: "Expliquez ce qui s'est passé en détail…",
                evidence: "Photos et vidéos",
                uploading: "Envoi des preuves…",
                submitting: "Envoi…",
                submitBtn: "Envoyer le signalement",
                success: "Incident signalé",
                error: "L'incident n'a pas pu être signalé",
                step1: "1. Sélectionner la catégorie",
                step2: "2. Détails de l'incident",
                step3: "3. Preuves photo",
                form: {
                    title: "Titre du problème",
                    desc: "Description détaillée"
                },
                dutyTitle: "Signalez vite pour vous protéger",
                dutyDesc: "En tant que locataire, vous répondez des dégradations survenues pendant la location (loi du 6 juillet 1989, art. 7). Signaler vite un problème, photos datées à l'appui, protège votre dépôt de garantie et évite que les dégâts ne s'aggravent."
            },
            messages: {
                loadError: "Impossible de charger vos litiges",
                loadDetailError: "Impossible de charger le détail du litige",
                addEvidenceSuccess: "Preuve ajoutée",
                addEvidenceError: "Impossible d'ajouter la preuve",
                responseSuccess: "Réponse envoyée",
                responseError: "La réponse n'a pas pu être envoyée",
                uploading: "Envoi…",
                submitting: "Envoi…"
            }
        },
        applications: {
            perMonth: "mois",
            processing: "Traitement…",
            myApplications: "Mes candidatures",
            receivedApplications: "Candidatures reçues",
            noApplications: "Aucune candidature",
            noApplicationsDesc: "Votre recherche ne fait que commencer.",
            browseProperties: "Parcourir les logements",
            newSearch: "Nouvelle recherche",
            submittedOn: "Envoyée le {{date}}",
            viewProperty: "Voir le bien",
            status: {
                all: "Tout",
                pending: "En attente",
                reviewing: "À l'étude",
                approved: "Acceptée",
                rejected: "Refusée",
                withdrawn: "Retirée",
                lease_created: "Bail créé"
            },
            withdraw: "Retirer ma candidature",
            withdrawConfirm: "Voulez-vous vraiment retirer votre candidature ? Cette action est irréversible.",
            withdrawSuccess: "Candidature retirée",
            trustScore: "Score de confiance",
            verified: "Contrôlé",
            unverified: "Non contrôlé",
            employment: "Emploi",
            identity: "Identité",
            resources: "Ressources",
            approve: "Accepter",
            reject: "Refuser",
            approveConfirm: "Voulez-vous vraiment accepter cette candidature ? Toutes les autres candidatures pour ce bien seront automatiquement refusées.",
            rejectConfirm: "Voulez-vous vraiment refuser cette candidature ?",
            approveSuccess: "Candidature acceptée",
            rejectSuccess: "Candidature refusée",
            createLease: "Créer le bail",
            filters: "Filtres",
            all: "Tout",
            coverLetter: "Lettre de motivation",
            tenantDossier: "Dossier du locataire",
            viewDossier: "Voir le dossier"
        },

        settings: {
            title: "Paramètres",
            subtitle: "Gérez votre profil, votre sécurité et vos préférences.",
            tabs: {
                profile: "Profil",
                notifications: "Notifications",
                privacy: "Confidentialité",
                preferences: "Préférences"
            },
            account: {
                errors: {
                    passwordChange: "Le mot de passe n'a pas pu être modifié",
                },
                profileDetails: "Détails du profil",
                avatarFormat: "Format d'avatar",
                avatarDesc: "Autorisés : JPG, PNG, WEBP. Taille max. : 2 Mo.",
                bio: "Bio",
                saveChanges: "Enregistrer les modifications",
                saving: "Enregistrement…",
                security: "Sécurité",
                currentPassword: "Mot de passe actuel",
                newPassword: "Nouveau mot de passe",
                confirmPassword: "Confirmer le mot de passe",
                updatePassword: "Changer de mot de passe",
                emailAddress: "Adresse e-mail",
                newEmail: "Nouvel e-mail",
                requestEmailChange: "Changer d'adresse e-mail",
                verifyEmail: "Vérifier l'e-mail",
                verifyEmailDesc: "Vérifiez votre e-mail pour accéder à toute la plateforme.",
                resendLink: "Renvoyer le lien",
                sending: "Envoi en cours…",
                general: "Général",
                messages: {
                    avatarError: "La photo n'a pas pu être envoyée. Réessayez.",
                    profileSuccess: "Profil mis à jour !",
                    profileError: "Impossible de mettre à jour le profil",
                    passwordSuccess: "Mot de passe modifié",
                    passwordMatchError: "Les nouveaux mots de passe ne correspondent pas",
                    emailLinkSent: "Lien de vérification envoyé à {{email}}",
                    emailSent: "E-mail de vérification envoyé !",
                    emailError: "Impossible de changer d'adresse e-mail"
                }
            },
            privacy: {
                deleteMismatch: "Saisissez exactement le mot de confirmation pour supprimer votre compte.",
                deleteSuccess: "Votre compte et vos données ont été supprimés.",
                dataTitle: "Données et confidentialité",
                dataDesc: "Nous prenons votre vie privée au sérieux. Vos données sont traitées conformément au règlement général sur la protection des données (RGPD). Vous avez le droit d'accéder, de rectifier ou de supprimer vos données personnelles à tout moment.",
                dangerTitle: "Zone sensible",
                dangerDesc: "Supprimer définitivement votre compte. Cette action est irréversible. Votre profil, vos biens, vos préférences et vos informations personnelles seront complètement anonymisés ou supprimés.",
                deleteConfirmTitle: "Supprimer le compte ?",
                deleteConfirmDesc: "Cette action ne peut pas être annulée. Toutes vos données personnelles seront anonymisées conformément à l'article 17 du RGPD.",
                deleting: "Suppression…",
                typeConfirm: "Tapez {{target}} pour confirmer",
                gdprData: "RGPD et données"
            },
            preferences: {
                challenge: "Principal défi",
                propertyCount: "Taille du portefeuille",
                tenantCriteria: "Locataire idéal",
                urgency: "Urgence",
                urgencyLevel: "Échéance",
                title: "Mes préférences",
                matchingCriteria: "Mes critères",
                identity: "Identité",
                housing: "Logement",
                location: "Emplacement",
                amenities: "Équipements",
                tenant: "Locataire",
                requirements: "Exigences",
                languages: "Langues",
                maxBudget: "Budget max.",
                minSurface: "Surface min.",
                furnished: "Meublé",
                near: "À proximité de",
                transport: "Transport",
                mustHave: "Indispensables",
                tenantType: "Type de locataire",
                guarantees: "Garanties",
                rules: "Règles",
                caf: "Aides au logement",
                cafPreference: "Aide CAF/APL",
                cafEligibility: "Éligibilité CAF",
                updated: "Mis à jour !",
                failed: "Enregistrement impossible",
                updating: "Mise à jour…",
                notSet: "Non défini",
                options: {
                    all: "Tout ça à la fois",
                    avoidingFraud: "Éviter les fraudes",
                    findingTenants: "Trouver des locataires",
                    planning: "J'anticipe",
                    regulations: "Comprendre la réglementation",
                    soon: "Dans les prochains mois",
                    urgent: "Urgent",
                    furnished: "Meublé",
                    unfurnished: "Non meublé",
                    noPreference: "Pas de préférence",
                    female: "Femme",
                    male: "Homme",
                    other: "Autre",
                    student: "Étudiants",
                    employee: "Salariés",
                    freelancer: "Freelances",
                    family: "Familles",
                    frenchPreferred: "Français préféré",
                    international: "International",
                    metro: "Métro",
                    bus: "Bus",
                    rer: "RER/Train",
                    bike: "Vélo",
                    fiber: "Fibre",
                    parking: "Parking",
                    balcony: "Balcon",
                    elevator: "Ascenseur",
                    laundry: "Buanderie",
                    dishwasher: "Lave-vaisselle",
                    visale: "Visale",
                    garantme: "GarantMe",
                    parents: "Parents",
                    bank: "Banque",
                    noSmoking: "Non-fumeur",
                    noPets: "Pas d'animaux",
                    noParties: "Pas de fêtes",
                    yes: "Oui",
                    no: "Non",
                    notSure: "Je ne sais pas"
                }
            },
            notifications: {
                title: "Préférences de contact",
                subtitle: "Choisissez comment Roomivo vous contacte.",
                saveChanges: "Enregistrer les modifications",
                saving: "Enregistrement…",
                saved: "Préférences enregistrées !",
                error: "Impossible d'enregistrer vos préférences",
                channels: "Canaux",
                inApp: "Dans l'application",
                inAppDesc: "Alertes en temps réel sur la plateforme",
                alwaysOn: "Toujours activé",
                email: "E-mail",
                emailDesc: "Infos importantes et activité",
                whatsapp: "WhatsApp",
                whatsappDesc: "Notifications mobiles instantanées",
                frequency: "Fréquence",
                primaryMethod: "Canal principal",
                privacyNotice: "Confidentialité protégée",
                privacyDesc: "Vos coordonnées personnelles ne sont partagées avec des tiers contrôlés qu'après identification mutuelle. Toute communication initiale est sécurisée via la messagerie Roomivo.",
                options: {
                    instant: "Instantané",
                    daily: "Quotidien",
                    weekly: "Hebdomadaire"
                }
            },
            legal: {
                terms: {
                    title: 'Conditions d\'Utilisation',
                    subtitle: 'Conditions Générales d\'Utilisation (CGU)',
                    description: 'En utilisant Roomivo, vous acceptez ces conditions.',
                    sections: {
                        service: {
                            title: '1. Description du Service',
                            content: 'Roomivo est une plateforme technologique sur laquelle les propriétaires publient des annonces et les locataires candidatent. Elle fournit des outils pour vérifier des documents d\'identité et de revenus, générer un bail à partir du modèle officiel et le signer électroniquement. Roomivo n\'est pas une agence immobilière et n\'agit pour le compte d\'aucune des parties.'
                        },
                        obligations: {
                            title: '2. Obligations de l\'Utilisateur',
                            content: 'Les utilisateurs doivent fournir des informations exactes. La falsification ou les documents trompeurs entraînent la résiliation immédiate du compte. Vous êtes responsable de la sécurité de votre compte.'
                        },
                        fraud: {
                            title: '3. Prévention de la Fraude',
                            content: 'Les vérifications d\'identité et de revenus sont automatisées : un programme lit le document que vous déposez et donne un résultat avec son niveau de confiance. Il est interdit de déposer un document falsifié ou appartenant à une autre personne ; le compte est alors fermé et les faits peuvent être signalés aux autorités.'
                        },
                        liability: {
                            title: '4. Limitation de Responsabilité',
                            content: 'Les décisions de location incombent exclusivement aux parties concernées. Roomivo n\'est pas responsable des issues de transactions ou des litiges.'
                        }
                    },
                    lastUpdated: 'Dernière mise à jour : Avril 2026'
                },
                privacy: {
                    title: 'Confidentialité',
                    subtitle: 'Protection des Données',
                    description: 'Vos données sont cryptées et gérées dans le strict respect des normes RGPD.',
                    sections: {
                        collection: {
                            title: 'Collecte des Données',
                            content: 'Nous collectons des données d\'identité, de revenus et d\'emploi strictement à des fins de vérification locative.'
                        },
                        encryption: {
                            title: 'Chiffrement et minimisation des données',
                            content: 'Les données sont chiffrées en transit (TLS). Les documents sources de vérification sont traités de manière transitoire puis supprimés — nous conservons le résultat signé, pas vos documents.'
                        }
                    }
                },
                notice: {
                    title: 'Mentions Légales',
                    subtitle: 'Informations Légales',
                    editor: {
                        title: 'Éditeur du Site',
                        company: 'Roomivo',
                        form: 'Projet d\'étudiant-entrepreneur — Statut National Étudiant-Entrepreneur (SNEE)',
                        capital: 'Non immatriculé — pas de SIRET (incubé via PÉPITE Pays de la Loire / Audencia)',
                        hq: 'Contact : contact@roomivo.eu',
                        note: 'Roomivo est un projet d\'étudiant-entrepreneur développé sous le Statut National Étudiant-Entrepreneur (SNEE), accompagné par PÉPITE Pays de la Loire (Ministère de l\'Enseignement supérieur et de la Recherche) et le Hub entrepreneurial d\'Audencia. En phase d\'incubation, le projet n\'est pas encore immatriculé et ne dispose pas de numéro SIRET ; ces mentions seront mises à jour lors de la création de la structure.',
                        labels: {
                            company: 'Éditeur',
                            form: 'Statut Juridique',
                            capital: 'Immatriculation',
                            hq: 'Contact'
                        }
                    }
                }
            }
        }
    }
};
