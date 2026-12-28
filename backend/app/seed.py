"""Idempotent seed script for initial Perfectdoc service divisions, FAQs, and gallery categories.
Does NOT create any fake customer inquiries, fake social links, or hardcoded admin credentials.
"""
from __future__ import annotations

from app import create_app
from app.extensions import db
from app.models import FAQ, GalleryCategory, LegalDocument, Service, ServiceCategory

SEED_CATEGORIES = [
    # Document Services (Division A)
    {
        "name": "CSC Services",
        "slug": "csc-services",
        "division": "document",
        "icon": "account_balance",
        "display_order": 1,
        "description": "Assistance with citizen digital services, utility bill payments, banking service support, and certificate applications.",
        "services": [
            ("CSC Citizen Application Assistance", "Assistance with Common Service Centre digital services and citizen applications.", "Assistance for online citizen services, certificate form submission, and digital application tracking at our Zirakpur center.", True),
            ("Utility Bill & FASTag Assistance", "Electricity, water, gas bill payments, mobile/DTH recharge, and FASTag support.", "Convenient support for utility bill payments, recharges, and FASTag service assistance.", False),
            ("Banking & Financial Assistance", "Money transfer assistance, AEPS/micro-ATM support where authorised, and insurance form assistance.", "Guided support for routine financial and insurance documentation requests.", False),
        ],
    },
    {
        "name": "Cyber Cafe Services",
        "slug": "cyber-cafe-services",
        "division": "document",
        "icon": "print",
        "display_order": 2,
        "description": "Colour and black & white printing, photocopying, scanning, lamination, passport photos, and resume typing.",
        "services": [
            ("Document Printing & Photocopy", "Black & white and colour printing, photocopying, and document set preparation.", "High-clarity printing, photocopying, and organised document sets for personal, academic, and official requirements.", True),
            ("Document Scanning, PDF & Lamination", "Clear scanning, PDF compilation, file compression, image resizing, and lamination.", "Digital scanning and PDF preparation tailored for online portal upload specifications, along with document lamination.", False),
            ("Passport Size Photo & PVC Card Printing", "Passport-size photographs, photo editing/resizing, and PVC/ID card printing.", "Quick photo resizing for portals and durable PVC/ID card printing services.", False),
        ],
    },
    {
        "name": "Government Documentation Assistance",
        "slug": "government-documentation-assistance",
        "division": "document",
        "icon": "assignment",
        "display_order": 3,
        "description": "Guidance for PAN, Aadhaar updates, Voter ID, income/residence/caste certificates, and public scheme forms.",
        "services": [
            ("PAN & Aadhaar Assistance", "New PAN application, PAN correction/reprint, Aadhaar update assistance, and Aadhaar PVC card order.", "Guided form preparation and document checklist verification for PAN and Aadhaar related requests.", True),
            ("Certificates & Voter ID Assistance", "Voter ID services, birth/death, caste, income, and residence certificate form assistance.", "Assistance with filling and submitting online forms for state and citizen certificates.", False),
            ("Government Scheme Applications", "Support with government online forms, portal registration, and document uploads.", "Step-by-step form filling and portal submission assistance for eligible public schemes.", False),
        ],
    },
    {
        "name": "Online Documentation",
        "slug": "online-documentation",
        "division": "document",
        "icon": "description",
        "display_order": 4,
        "description": "Support for online form filling, document uploads, PDF preparation, rent agreements, and affidavit drafting.",
        "services": [
            ("Online Form Filling & Portal Uploads", "Support for online exam, job, scholarship, and portal applications with document upload.", "Accurate online form filling, photo/signature resizing, and PDF upload assistance.", True),
            ("Rent Agreement & Affidavit Drafting", "Rent agreement, lease agreement, affidavit drafting, declaration documents, and e-stamp assistance.", "Professional typing and formatting for rent agreements, affidavits, declarations, and notary coordination.", False),
            ("Resume / CV & Document Typing", "Resume/CV preparation, legal document printing, and English/Punjabi/Hindi typing support.", "Cleanly formatted resumes, letters, and typed documents ready for print or digital submission.", False),
        ],
    },
    {
        "name": "Digital Services",
        "slug": "digital-services",
        "division": "document",
        "icon": "devices",
        "display_order": 5,
        "description": "Business registration assistance, GST/Udyam (MSME) forms, email assistance, and computer-based digital work.",
        "services": [
            ("Udyam (MSME) & Business Documentation", "Business registration assistance, GST registration/return assistance, and Udyam (MSME) forms.", "Documentation support for small businesses, Udyam registration, and company/LLP paperwork preparation.", True),
            ("Email, PDF & Digital File Support", "PDF conversion, document merging, email assistance, and online appointment booking.", "Hands-on digital assistance for converting, compressing, emailing, and organizing digital records.", False),
        ],
    },
    {
        "name": "Other Document Services",
        "slug": "other-document-services",
        "division": "document",
        "icon": "folder_shared",
        "display_order": 6,
        "description": "OCI/NRI documentation assistance, police clearance certificate (PCC) forms, and courier coordination.",
        "services": [
            ("OCI, NRI & Embassy Documentation", "OCI application/renewal assistance, NRI documentation, and embassy appointment support.", "Document file preparation and appointment assistance for OCI and NRI documentation requirements.", False),
            ("Courier & Miscellaneous Documentation", "Document courier coordination, trademark application assistance, and NGO/deed paperwork.", "Additional document typing, file preparation, and courier dispatch support tailored to your needs.", False),
        ],
    },
    # Travel Services (Division B)
    {
        "name": "Passport Assistance",
        "slug": "passport-assistance",
        "division": "travel",
        "icon": "badge",
        "display_order": 1,
        "description": "Fresh passport applications, renewals, Tatkal paperwork, PCC guidance, and appointment scheduling.",
        "services": [
            ("Fresh Passport Assistance", "Assistance with preparing application details and documentation for new passport requests.", "Complete guidance on required documents, online form submission, and PSK appointment scheduling for fresh passports.", True),
            ("Passport Renewal & Re-issue", "Guidance for passport renewal forms, supporting records, Tatkal, and lost/damaged re-issue.", "Assistance with passport renewal, correction, Tatkal file preparation, and Police Clearance Certificate (PCC) applications.", False),
        ],
    },
    {
        "name": "Visa Assistance",
        "slug": "visa-assistance",
        "division": "travel",
        "icon": "public",
        "display_order": 2,
        "description": "Tourist, student, work, and family visit visa documentation checklists, file preparation, and appointments.",
        "services": [
            ("Tourist & Family Visit Visa Assistance", "Support with organizing tourist and family visit visa forms and travel documentation.", "Checklist preparation, application form assistance, and appointment coordination for tourist and visitor visas.", True),
            ("Student & Work Visa Documentation", "Helpful guidance on documentation checklists, file prep, and embassy appointments.", "Structured file compilation and document formatting for student, work, and Schengen/UK/USA/Canada/Australia visa applications.", False),
        ],
    },
    {
        "name": "Tour Packages",
        "slug": "tour-packages",
        "division": "travel",
        "icon": "luggage",
        "display_order": 3,
        "description": "Domestic and international holiday packages for families, couples, and groups across popular destinations.",
        "services": [
            ("Domestic Tour Packages", "Explore holiday package options for Himachal, Uttarakhand, Kashmir, Rajasthan, and more.", "Customisable domestic holiday and family tour itineraries tailored to your schedule and preferences.", True),
            ("International Tour Packages", "Holiday packages for Dubai, Thailand, Bali, Singapore, Malaysia, Maldives, Europe, and more.", "Curated international tour, honeymoon, and group holiday arrangements with end-to-end itinerary support.", False),
        ],
    },
    {
        "name": "Travel Booking",
        "slug": "travel-booking",
        "division": "travel",
        "icon": "flight_takeoff",
        "display_order": 4,
        "description": "Domestic and international flight tickets, hotel reservations, train tickets, and bus bookings.",
        "services": [
            ("Flight & Hotel Booking Assistance", "Domestic and international flight ticket bookings along with hotel reservations.", "Convenient booking support for flights and verified hotel stays for personal or corporate travel.", True),
            ("Train & Bus Ticket Booking", "Assistance with rail travel planning, train ticket bookings, and bus reservations.", "Quick ticket booking assistance for intercity train and bus routes.", False),
        ],
    },
    {
        "name": "Vehicle Booking",
        "slug": "vehicle-booking",
        "division": "travel",
        "icon": "directions_car",
        "display_order": 5,
        "description": "Car rentals, outstation cab bookings, airport transfers, and group vehicle arrangements.",
        "services": [
            ("Car Rental & Airport Transfers", "Local car rentals, airport pickups/drops, and corporate vehicle arrangements.", "Dependable cab and car booking options for Chandigarh Tricity, airport transfers, and local travel.", True),
            ("Outstation & Group Taxi Booking", "Outstation cab bookings and multi-seater vehicle arrangements for family or group trips.", "Flexible outstation taxi and tempo traveller booking assistance from Zirakpur and Mohali.", False),
        ],
    },
    {
        "name": "Other Travel Services",
        "slug": "other-travel-services",
        "division": "travel",
        "icon": "card_travel",
        "display_order": 6,
        "description": "Travel insurance assistance, corporate itinerary planning, cruise booking assistance, and overseas travel support.",
        "services": [
            ("Travel Insurance & Cruise Assistance", "Travel insurance policy assistance, cruise booking enquiries, and overseas travel checklists.", "Guidance on travel insurance documentation and specialised itinerary planning.", False),
        ],
    },
]

SEED_GALLERY_CATEGORIES = [
    ("Office & Workspace", "office-workspace", "Inside Perfect Document & Travel Center in Dhakol, Zirakpur."),
    ("Document Services", "document-services", "Documentation desk, printing, scanning, and citizen service work."),
    ("Travel Services", "travel-services", "Passport, visa consultation, holiday planning, and travel desk."),
    ("Customer Assistance", "customer-assistance", "One-on-one support at our Zirakpur service counter."),
]

SEED_HOME_FAQS = [
    (
        "What services does Perfect Document & Travel Center provide?",
        "We provide two main divisions of service: Document Services (CSC services, cyber cafe support, online documentation, government application assistance, and digital services) and Travel Services (passport assistance, visa assistance, tour packages, travel bookings, and vehicle bookings).",
    ),
    (
        "How can I inquire about document services?",
        "You can submit an inquiry through our Contact Us form, email doc@perfectdoc.in, call 6009860400 or 6009870300, or visit our Zirakpur center directly.",
    ),
    (
        "Do you provide passport and visa assistance?",
        "Yes, we assist with fresh passport applications, passport renewals, Tatkal paperwork, Police Clearance Certificate (PCC) forms, and tourist, student, work, or visit visa documentation.",
    ),
    (
        "Can I inquire about travel packages and vehicle bookings?",
        "Yes, you can contact our travel desk at travel@perfectdoc.in or submit an inquiry on our website for domestic and international tour packages, flight/train/hotel bookings, and local or outstation vehicle bookings.",
    ),
    (
        "Where is Perfect Document & Travel Center located?",
        "We are located at Sco Number 1 Ms Enclave Near Cozy Homes Dhakol (Zirakpur) Tehsil Sas Nagar Mohali (140603), Punjab, serving Zirakpur, Mohali, SAS Nagar, and the Chandigarh Tricity region.",
    ),
]

SEED_CONTACT_FAQS = [
    (
        "How can I contact Perfect Document & Travel Center?",
        "You can reach us using the inquiry form on this page, by calling 6009860400 or 6009870300, by emailing doc@perfectdoc.in or travel@perfectdoc.in, or by visiting our center in Dhakol (Zirakpur).",
    ),
    (
        "Which email address should I use for document-related inquiries?",
        "Please write to doc@perfectdoc.in for CSC services, cyber cafe work, online forms, government documentation assistance, or digital services.",
    ),
    (
        "Which email address should I use for travel-related inquiries?",
        "Please write to travel@perfectdoc.in for passport assistance, visa documentation, tour packages, flight/train/hotel bookings, or vehicle bookings.",
    ),
    (
        "What information should I provide in the inquiry form?",
        "Please share your full name, a valid mobile number, select the relevant division (Document or Travel) and category, and briefly describe your requirement so our team can assist you accurately.",
    ),
    (
        "Can I visit the center in person without an appointment?",
        "Yes, you are welcome to visit our office at Sco Number 1 Ms Enclave Near Cozy Homes Dhakol (Zirakpur), Tehsil SAS Nagar, Mohali (140603), or call ahead on 6009860400 to confirm required documents.",
    ),
]


SEED_LEGAL_DOCUMENTS = [
    (
        "privacy-policy",
        "Privacy Policy",
        "<h2>1. Information We Collect</h2>\n<p>Perfect Document &amp; Travel Center (&ldquo;Perfectdoc&rdquo;) collects the contact and inquiry details you voluntarily submit, such as your full name, mobile number, optional email address, selected service division, category, and message.</p>\n\n<h2>2. How We Use Your Information</h2>\n<p>Your information is used strictly to evaluate and respond to your documentation or travel inquiry, coordinate requested assistance, and maintain internal service records. We do not sell or rent customer contact details to third parties.</p>\n\n<h2>3. Data Security &amp; Spam Protection</h2>\n<p>Inquiry submissions are protected by Google reCAPTCHA v3 and transmitted over secure encrypted connections. Access to customer inquiry records is restricted to our authorized administrator.</p>\n\n<h2>4. Contact Information</h2>\n<p>For privacy questions, write to <a href=\"mailto:support@perfectdoc.in\">support@perfectdoc.in</a> or visit Sco Number 1 Ms Enclave Near Cozy Homes Dhakol (Zirakpur), Tehsil SAS Nagar, Mohali (140603).</p>",
    ),
    (
        "refund-cancellation-policy",
        "Refund & Cancellation Policy",
        "<h2>1. Service Assistance &amp; Consultation Fees</h2>\n<p>Perfect Document &amp; Travel Center provides document preparation, CSC/cyber cafe assistance, and travel booking/documentation support. Any cancellation or refund eligibility depends on the stage of processing and applicable third-party authority, airline, hotel, or portal policies.</p>\n\n<h2>2. Third-Party Portal &amp; Government Fees</h2>\n<p>Statutory portal fees, government charges, e-stamp charges, visa fees, or airline/rail cancellation charges paid to external authorities or booking providers are governed by those respective providers&apos; non-refundable or partial-refund rules.</p>\n\n<h2>3. Cancellation Requests</h2>\n<p>To request cancellation or discuss a service issue, please contact our center promptly on <strong>6009860400</strong> or email <a href=\"mailto:support@perfectdoc.in\">support@perfectdoc.in</a> with your reference details.</p>",
    ),
    (
        "terms-and-conditions",
        "Terms & Conditions",
        "<h2>1. Scope of Services</h2>\n<p>Perfect Document &amp; Travel Center provides documentation assistance, cyber cafe services, and travel-related booking and documentation support. Final processing timelines and approvals by external portals, embassies, airlines, or authorities remain subject to their respective rules.</p>\n\n<h2>2. Accuracy of Submitted Information</h2>\n<p>Visitors and customers must be 18 years of age or older to submit inquiries and are responsible for ensuring all submitted personal details and supporting documents are accurate and authentic.</p>\n\n<h2>3. Contact</h2>\n<p>For questions regarding these Terms &amp; Conditions, email <a href=\"mailto:support@perfectdoc.in\">support@perfectdoc.in</a> or call <strong>6009860400</strong>.</p>",
    ),
    (
        "cookie-policy",
        "Cookie Policy",
        "<h2>1. What Are Cookies?</h2>\n<p>Cookies and similar browser storage technologies are small files stored on your device to keep websites functional, remember your preferences, and protect forms against automated abuse.</p>\n\n<h2>2. How Perfectdoc Uses Cookies</h2>\n<ul><li><strong>Essential &amp; Preference Storage:</strong> Remembers your cookie consent choice so the banner does not repeatedly interrupt your visit.</li><li><strong>Security Protection:</strong> Google reCAPTCHA v3 uses necessary security signals on the Contact Us form to prevent spam submissions.</li></ul>\n\n<h2>3. Managing Cookies</h2>\n<p>You can clear or block cookies through your browser settings at any time. Blocking security cookies may affect inquiry form submission.</p>",
    ),
    (
        "disclaimer",
        "Disclaimer",
        "<h2>1. Independent Service Center</h2>\n<p>Perfect Document &amp; Travel Center (Perfectdoc) is an independent document assistance and travel service center located in Dhakol (Zirakpur), Tehsil SAS Nagar, Mohali, Punjab. Unless explicitly stated for an authorised citizen service point, we assist customers with documentation preparation and online applications and are not a government department or embassy.</p>\n\n<h2>2. Information Accuracy</h2>\n<p>While we strive to keep service descriptions and guidance accurate, portal procedures, documentation requirements, and travel rules issued by external authorities or carriers may change without prior notice.</p>\n\n<h2>3. Contact</h2>\n<p>For clarifications, reach us at <a href=\"mailto:support@perfectdoc.in\">support@perfectdoc.in</a> or call <strong>6009860400</strong>.</p>",
    ),
]


def seed_database() -> None:
    if ServiceCategory.query.count() == 0:
        for cat_data in SEED_CATEGORIES:
            cat = ServiceCategory(
                name=cat_data["name"],
                slug=cat_data["slug"],
                division=cat_data["division"],
                icon=cat_data["icon"],
                display_order=cat_data["display_order"],
                description=cat_data["description"],
                is_active=True,
            )
            db.session.add(cat)
            db.session.flush()
            for idx, (svc_name, short_desc, detail_desc, is_featured) in enumerate(cat_data["services"], start=1):
                slug = svc_name.lower().replace("&", "and")
                slug = "".join(ch if ch.isalnum() else "-" for ch in slug)
                slug = "-".join(part for part in slug.split("-") if part)
                svc = Service(
                    category_id=cat.id,
                    division=cat.division,
                    name=svc_name,
                    slug=slug,
                    short_description=short_desc,
                    detailed_description=detail_desc,
                    icon=cat.icon,
                    display_order=idx,
                    is_active=True,
                    is_featured=is_featured,
                )
                db.session.add(svc)

    if GalleryCategory.query.count() == 0:
        for idx, (name, slug, desc) in enumerate(SEED_GALLERY_CATEGORIES, start=1):
            db.session.add(
                GalleryCategory(
                    name=name,
                    slug=slug,
                    description=desc,
                    display_order=idx,
                    is_active=True,
                )
            )

    if FAQ.query.filter_by(page_type="home").count() == 0:
        for idx, (q, a) in enumerate(SEED_HOME_FAQS, start=1):
            db.session.add(FAQ(page_type="home", question=q, answer=a, display_order=idx, is_active=True))

    if FAQ.query.filter_by(page_type="contact").count() == 0:
        for idx, (q, a) in enumerate(SEED_CONTACT_FAQS, start=1):
            db.session.add(FAQ(page_type="contact", question=q, answer=a, display_order=idx, is_active=True))

    for slug, title, content in SEED_LEGAL_DOCUMENTS:
        if not LegalDocument.query.filter_by(slug=slug).first():
            db.session.add(LegalDocument(slug=slug, title=title, content=content, is_active=True))

    db.session.commit()


if __name__ == "__main__":
    app = create_app()
    with app.app_context():
        seed_database()
        print("Perfectdoc database seed completed.")
