"""The company systems, manual titles and What's New entry that used to be hard-coded in the frontend.

Loaded only by `python -m app.seed --defaults`, and only into empty tables,
so it can never overwrite what managers have edited.
"""

QUICK_LINKS = [
    ("MYB Internal Site", "http://192.0.15.99/#/d/home", "doc",
     "internal site home myb"),
    ("H.O. Meeting Room Booking", "http://192.0.15.36/mrbs/day.php", "meeting",
     "room booking calendar meeting conference room"),
    ("IT Support Ticket",
     "http://192.0.15.99:8055/assets/5aa69f40-3e08-490d-8eab-c20f7d4116e5", "ticket",
     "helpdesk it support issue ticket bug technical support"),
    ("ESS Portal", "https://hrms.behbehanimotors.com/Ess", "user",
     "leave payslip attendance employee self service ess hr"),
    ("ERP Portal", "https://myb.oneerpcloud.com/oneerp/", "database",
     "erp oneerp enterprise resource planning system"),
    ("POS System", "https://myb-pos.eshopaid.com/mshopaid_myb/", "shopping-cart",
     "pos point of sale sales cashier retail shop"),
    ("Payment Link", "https://Luxury.moradbehbehani.com", "card",
     "payment payments online payment luxury invoice"),
    ("Telephone List",
     "http://192.0.15.99:8055/assets/a927b897-884a-4e3a-b817-bdb37d9158a1", "phone",
     "phone telephone extension directory staff contact"),
    ("Customer Wishlist", "http://192.0.15.19/lead-enquiries", "star",
     "customer wishlist leads enquiries customer requests"),
    ("Workshop Portal", "http://192.0.15.19/workshop/", "shield",
     "workshop portal vehicle service repair workshop tracker"),
]

# Titles only: the PDF/link is left empty for managers to upload. A manual with
# no link stays off the public page until one is added.
DOC_TILES = [
    ("Employee Handbook", "book",
     "employee handbook hr rules policy conduct procedures"),
    ("ESS Portal Guide", "user",
     "ess portal guide employee self service instructions help"),
    ("Money Laundering Prevention & Control", "shield",
     "aml anti money laundering compliance kyc money laundering prevention"),
    ("Document Management System", "folder",
     "dms document management documents files records"),
    ("Organizational Flowchart", "chart",
     "organization organizational flowchart org chart structure hierarchy departments"),
    ("Pay by Link", "card",
     "pay payment payment link invoice online payment"),
]

WHATS_NEW = [
    ("New intranet, same shortcuts",
     "We've refreshed the homepage. All your usual links are still here — "
     "just look nicer and load faster."),
]
