# BloodTrust — Permissioned Blockchain Blood Donation & Verification Prototype

**Course:** Blockchain Technology and Applications  
**Department:** Department of AI/DS, School of Artificial Intelligence — University of Management and Technology (UMT)  
**Project Type:** Phase 02 Interactive Simulation & Prototype  

---

## 1. Project Overview

**BloodTrust** is a browser-based simulation of a **permissioned consortium blockchain** designed to improve trust, traceability, and data integrity in emergency blood donation networks.

In conventional blood donation systems, donor records are fragmented across isolated hospital and blood-bank databases, making it difficult to verify donor authenticity, prevent duplicate or fraudulent donation entries, or detect unauthorized edits to medical records—while exposing sensitive Personally Identifiable Information (PII) if shared openly.

BloodTrust solves this using a **hybrid on-chain / off-chain architecture**:
* **Off-Chain Storage:** Stores sensitive donor PII (`name`, `phone`, `email`) and private rejection notes locally within the browser's `localStorage` (`bloodtrust.prototype.v1`).
* **On-Chain Permissioned Ledger:** Anchors an append-only, SHA-256 hash-linked chain of verifiable events (`DONOR_REGISTERED`, `DONOR_VERIFIED`, `VERIFICATION_REJECTED`, `DONATION_RECORDED`, `DONOR_UPDATED`) containing only non-sensitive metadata and cryptographic SHA-256 hashes of the off-chain donor records.

> **Scope Note:** This application is an academic prototype/simulation running entirely in the browser with synthetic data. No live blockchain network, external database, hospital integration, or real personal data is used.

---

## 2. Project Objectives

1. **Establish Cross-Organization Trust:** Enable independent hospitals and blood banks to verify donor profiles and audit donation histories on a shared, tamper-evident ledger.
2. **Protect Donor Privacy:** Keep personal contact details off-chain while anchoring canonical SHA-256 record hashes on-chain to comply with healthcare privacy principles.
3. **Enforce Role-Based Access Control (RBAC):** Restrict verification and donation-logging privileges strictly to authorized consortium organizations (`HOSP-A`, `BLOODBANK-B`, `HOSP-C`), preventing donors from self-verifying or fabricating donation records.
4. **Detect Off-Chain Tampering:** Continuously compare recomputed hashes of off-chain donor records against on-chain ledger anchors to flag unauthorized database modifications.
5. **Validate System Rules:** Provide an executable test suite (`TC-01` through `TC-12`) verifying input validation, access control, duplicate rejection, search filtering, and ledger integrity.

---

## 3. Key Features

* **Consortium Network Simulation:** Models 4 network nodes (`City General Hospital`, `Punjab Blood Bank`, `Services Hospital`, and `Consortium Operator`) with validator endorsements and SHA-256 block linking.
* **Donor Registration & Consent Workflow:** Validates donor registration inputs (name, valid blood group, city, area, phone format, email, and mandatory consent) and issues a unique reference (`DNR-1001+`) in `PENDING` state.
* **Authorized Verification & Rejection:** Allows verified hospital/blood-bank actors to approve donors (`VERIFIED`) or reject applications (`REJECTED`) while keeping rejection reasons strictly off-chain.
* **Duplicate-Protected Donation Logging:** Records verified donation events (`DON-5001+`) on the ledger while rejecting future-dated entries, unverified donors, and duplicate event references.
* **Verified Donor Discovery:** Searches only `VERIFIED` and `discoverable` donors by blood group, city, and local area, keeping `PENDING` and `REJECTED` profiles hidden.
* **Off-Chain Tamper Simulation & Integrity Audit:** Includes a built-in tamper simulator to modify an off-chain record directly without a ledger transaction, demonstrating immediate hash-mismatch detection while preserving on-chain block validity.
* **On-Chain Privacy Audit:** Automatically scans all committed ledger payloads to verify that donor names, phone numbers, and emails never leak onto the chain.
* **Executable Phase 02 Test Suite (`TC-01` – `TC-12`):** Runs 12 automated test cases directly in the UI with pass/fail status and execution metrics.

---

## 4. Technologies Used

* **HTML5 (`index.html`):** Semantic structure and user interface layout.
* **CSS3 (`styles.css`):** Responsive styling and visual status indicators for ledger blocks, roles, and audit checks.
* **Vanilla JavaScript (ES5/ES6):**
  * `js/sha256.js` — Client-side, dependency-free SHA-256 cryptographic hashing implementation.
  * `js/engine.js` — Permissioned ledger engine, RBAC rules, canonical hashing, tamper detection, and test runner (`TC-01`–`TC-12`).
  * `js/app-core.js` — Application state management, navigation, modals, and `localStorage` persistence.
  * `js/app-views.js` — Dynamic UI rendering for Overview, Donor Portal, Hospital Console, Find Donors, Ledger Explorer, Integrity Check, and Test Suite.
  * `js/app-actions.js` — Event delegation, form submissions, security drill execution, and deterministic demo capture states (`?demo=12.x`).

*No Node.js, external frameworks, Python libraries, or backend servers are required.*

---

## 5. Project Structure

```text
blood-donation-prototype/
├── index.html          # Main application entry point
├── styles.css          # Application stylesheet
├── README.md           # Project documentation and screenshot guide
├── requirements.txt    # Runtime requirements (zero external dependencies)
├── screenshots/        # UI and test execution screenshots for Phase 02/03 reports
└── js/
    ├── sha256.js       # Cryptographic SHA-256 hash utility
    ├── engine.js       # Simulated consortium ledger, RBAC, and TC-01..TC-12 suite
    ├── app-core.js     # State initialization, UI helpers, and overview rendering
    ├── app-views.js    # UI view templates for all portals and consoles
    └── app-actions.js  # User action handlers, form submissions, and demo capture modes
```

---

## 6. How to Run the Project

Because BloodTrust is built with standard HTML, CSS, and browser JavaScript, **you do not need Node.js, npm, or any database installation**.

### Option 1: Direct Browser Launch (Fastest)
1. Navigate to the `blood-donation-prototype` folder.
2. Double-click `index.html` to open it in any modern web browser (Chrome, Edge, Firefox, or Brave).

### Option 2: VS Code Live Server (Recommended)
1. Open the `blood-donation-prototype` folder in **Visual Studio Code**.
2. Install the **Live Server** extension (if not already installed).
3. Right-click `index.html` and select **Open with Live Server**.

### Option 3: Python Built-in HTTP Server
Open a terminal inside the `blood-donation-prototype` directory and run:
```bash
python -m http.server 8000
```
Then visit `http://localhost:8000` in your browser.

---

## 7. Screenshots & Visual Walkthrough (Where to Add Each Screenshot)

Save your captured screenshots inside the `screenshots/` directory using the filenames below so they render automatically in this README and align with your Phase 02/03 report figures.

> **Pro Tip:** `js/app-actions.js` includes built-in deterministic capture modes (`?demo=12.1` through `?demo=12.6`) when running on a local server (e.g., `http://localhost:8000/index.html?demo=12.1`) to automatically set up clean states for Figures 12.1–12.6!

### Figure 12.1 — Overview Dashboard & Synthetic Donor Register
* **How to capture:** Open `Overview` (or visit `index.html?demo=12.1`) showing the live KPIs, 4-node consortium status, and the seeded synthetic donor table (`DNR-1001` to `DNR-1004`).
* **Save as:** `screenshots/fig-12-1-overview-registry.png`
![Overview and Synthetic Donor Register](screenshots/fig-12-1-overview-registry.png)

### Figure 12.2 — Donor Registration & Pending Verification Receipt
* **How to capture:** Switch to the **Donor** role, go to **Donor Portal**, submit a new registration (or visit `index.html?demo=12.2`), and capture the green registration receipt showing `PENDING` status and the anchored `DONOR_REGISTERED` block hash.
* **Save as:** `screenshots/fig-12-2-donor-registration.png`
![Donor Registration Receipt](screenshots/fig-12-2-donor-registration.png)

### Figure 12.3 — Hospital Verification & On-Chain Receipt
* **How to capture:** Switch to the **Hospital** role (`HOSP-A`), open **Hospital Console**, click **Approve** on a pending donor (or visit `index.html?demo=12.3`), and capture the **Verification anchored** modal displaying the `DONOR_VERIFIED` payload and transaction ID.
* **Save as:** `screenshots/fig-12-3-hospital-verification.png`
![Hospital Verification Receipt](screenshots/fig-12-3-hospital-verification.png)

### Figure 12.4 — RBAC Security Drill (Donor Self-Verification Blocked)
* **How to capture:** In **Hospital Console**, click **Attempt verification as a donor** under the *Security drill* card (or visit `index.html?demo=12.4`) to capture the modal proving unauthorized self-verification is rejected without altering the ledger.
* **Save as:** `screenshots/fig-12-4-rbac-security-drill.png`
![RBAC Security Drill Blocked](screenshots/fig-12-4-rbac-security-drill.png)

### Figure 12.5 — Verified Donor Search & No-Match Empty State
* **How to capture:** Switch to **Patient / Family** and open **Find Donors**:
  * **12.5a (Verified Match):** Search for `A+` in `Lahore` (or visit `index.html?demo=12.5`) showing only verified, discoverable donors (`DNR-1001`) with masked contact info and on-chain proof.
  * **12.5b (No-Match Empty State):** Search for `AB-` in `Lahore` (or visit `index.html?demo=12.5b`) showing that pending/rejected donors are never leaked as fallback results.
* **Save as:** `screenshots/fig-12-5a-verified-search.png` and `screenshots/fig-12-5b-empty-search.png`
![Verified Donor Search Results](screenshots/fig-12-5a-verified-search.png)
![No-Match Search Empty State](screenshots/fig-12-5b-empty-search.png)

### Figure 12.6 — Confirmed Donation Recording Receipt
* **How to capture:** In **Hospital Console**, click **Record donation** next to a verified donor and submit (or visit `index.html?demo=12.6`) to capture the `DONATION_RECORDED` (`DON-5001`) transaction receipt.
* **Save as:** `screenshots/fig-12-6-donation-recorded.png`
![Donation Recorded Receipt](screenshots/fig-12-6-donation-recorded.png)

### Figure 12.7 — Ledger Explorer & Privacy Audit
* **How to capture:** Open **Ledger Explorer**, expand any block (e.g., `#4` or `#5`) to reveal the anchored JSON payload, `blockHash`, `prevHash`, and validator nodes alongside the green **Privacy audit: Clean** card.
* **Save as:** `screenshots/fig-12-7-ledger-explorer.png`
![Ledger Explorer and Privacy Audit](screenshots/fig-12-7-ledger-explorer.png)

### Figure 12.8 — Off-Chain Tamper Detection (Hash Mismatch)
* **How to capture:** Open **Integrity Check**, click **Tamper with DNR-1001**, and capture the red banner and **Mismatch** badge comparing the altered off-chain computed hash against the immutable on-chain anchor.
* **Save as:** `screenshots/fig-12-8-tamper-detection.png`
![Off-Chain Tamper Detection](screenshots/fig-12-8-tamper-detection.png)

### Figure 12.9 — Automated Phase 02 Test Suite (`TC-01` to `TC-12`)
* **How to capture:** Open **Test Suite**, click **Run all 12 tests**, and capture the `12/12` pass summary and individual test case results.
* **Save as:** `screenshots/fig-12-9-test-suite.png`
![Phase 02 Automated Test Suite Results](screenshots/fig-12-9-test-suite.png)

---

## 8. Future Work (Production Roadmap)

While this prototype demonstrates the business logic and cryptographic guarantees in a browser simulation, a production deployment would migrate the simulated components to:
* **Smart Contract Layer:** Deploy the RBAC and state-transition logic onto **Hyperledger Fabric** (chaincode) or an EVM-compatible permissioned network (Solidity).
* **Off-Chain Backend API:** Replace browser `localStorage` with a **FastAPI** REST service backed by PostgreSQL/MongoDB and institutional OAuth2/JWT authentication.
```

```markdown:Project Requirements:requirements.txt
# BloodTrust — Phase 02 Frontend Simulation Prototype
# -------------------------------------------------------------------------
# This project is built with 100% vanilla HTML5, CSS3, and client-side
# JavaScript (ES5/ES6). No third-party Python packages, Node.js modules,
# or external backend libraries are required to run the application.
#
# Runtime Environment:
# - Any modern web browser (Chrome, Edge, Firefox, Safari, Brave)
# - Optional: Python 3.x standard library (http.server) for local hosting:
#     python -m http.server 8000
```

I have updated `README.md` with dedicated screenshot sections mapped to your app's views and built-in `?demo=12.x` capture modes, and generated `requirements.txt` documenting that zero external dependencies are needed.