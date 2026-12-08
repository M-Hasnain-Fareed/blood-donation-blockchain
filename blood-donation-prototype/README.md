# BloodTrust — Emergency Blood Donation Verification (Prototype)

An academic simulation of the Phase 02 design: emergency donor registration, hospital
verification, verified donor search, donation history and a tamper-evident permissioned
ledger. No backend, no build step, no dependencies.

> **Scope:** this is a design prototype using fictional data. It is not connected to a real
> blockchain, hospital system, laboratory or donor register, and must not be used for real
> clinical decisions. "Anchoring" is simulated locally in the browser with SHA-256 hashes.

## Run it

Open `index.html` in any modern browser (Chrome, Edge, Firefox).

For a local server instead (optional):

```bash
cd blood-donation-prototype
python -m http.server 8787 --bind 127.0.0.1
```

Then visit <http://localhost:8787/>.

## What to try

| Area | What it demonstrates |
|---|---|
| Overview | System status, the 12 prototype capabilities, synthetic donor register, ledger activity |
| Donor Portal | Registration validation, pending-until-verified state, discoverability, contact updates |
| Hospital Console | Approve / reject with role checks and a simulated transaction receipt |
| Find Donors | Blood group + city search returning verified, discoverable donors only |
| Ledger Explorer | Hash-linked blocks, payload metadata, transaction references |
| Integrity Check | Tamper drill: alter an off-chain record, detect it, restore it |
| Test Suite | TC-01 to TC-12 executed against the in-browser engine |

Start as **Network Admin** (top bar) to see everything, or switch to **Donor**,
**Hospital** or **Patient / Family** to see role-based access control. Use
**Reset simulation** in the sidebar to restore the seeded data.

## Screenshot captures

The report figures can be regenerated deterministically with the `?demo=` parameter:

- `?demo=12.1` — synthetic donor register
- `?demo=12.2` — registration accepted (pending verification)
- `?demo=12.3` — authorised hospital verification receipt
- `?demo=12.4` — unauthorised verification attempt blocked
- `?demo=12.5` — A+ search with one verified match
- `?demo=12.5b` — AB− search with an empty state
- `?demo=12.6` — donation recorded receipt

The corresponding PNGs are in `screenshots/`.

## Files

```
index.html            page shell
styles.css            styling
js/sha256.js          dependency-free SHA-256
js/engine.js          ledger engine, RBAC, validation, TC-01..TC-12
js/app-core.js        layout, overview, modals, receipts
js/app-views.js       donor, hospital, search, ledger, integrity, tests
js/app-actions.js     event handling and demo capture modes
screenshots/          report figures
```
