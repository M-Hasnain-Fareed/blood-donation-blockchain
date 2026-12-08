/*
 * BloodTrust — prototype actions
 * Event delegation, session flow, dialogs and boot sequence.
 */
(function () {
  'use strict';

  var BT = window.BT;
  var BC = window.BloodChain;
  var store = BT.store;
  var esc = BT.esc;
  var icon = BT.icon;
  var LS_KEY = 'bloodtrust.prototype.v1';

  function refreshAfterChange(message, kind, title) {
    BT.save();
    BT.render();
    if (message) BT.toast(message, kind || 'success', title);
  }

  function openReject(ref) {
    var donor = BT.engine.findDonor(ref);
    if (!donor) return;
    BT.openModal({
      title: 'Reject verification',
      subtitle: ref + ' · ' + BT.maskName(donor.name),
      icon: 'x',
      body:
        '<form id="reject-form" class="form" data-form="reject" data-ref="' + esc(ref) + '">' +
          '<div class="warning-strip">' + icon('alert') + '<span>The rejection decision is appended to the ledger. The reason itself is stored off-chain and never published.</span></div>' +
          '<div class="field">' +
            '<label for="reject-reason">Off-chain review reason <span class="req">*</span></label>' +
            '<textarea class="textarea" id="reject-reason" name="reason" placeholder="e.g. Blood-group evidence could not be confirmed during review."></textarea>' +
            '<span class="field-hint">Minimum 5 characters. Never include real personal or medical data.</span>' +
          '</div>' +
        '</form>',
      footer:
        '<span class="modal-note">Ledger event: VERIFICATION_REJECTED</span>' +
        '<button class="btn btn-ghost" data-action="close-modal" type="button">Cancel</button>' +
        '<button class="btn btn-danger" type="submit" form="reject-form">' + icon('x') + 'Confirm rejection</button>'
    });
  }

  function openDonation(ref) {
    var donor = BT.engine.findDonor(ref);
    if (!donor) return;
    var nextRef = 'DON-' + BT.engine.state.nextDonationNumber;
    BT.openModal({
      title: 'Record a confirmed donation',
      subtitle: ref + ' · ' + BT.maskName(donor.name),
      icon: 'droplet',
      tone: 'green',
      body:
        '<form id="donation-form" class="form" data-form="donation" data-ref="' + esc(ref) + '">' +
          '<div class="proof-box" style="margin-top:0">' +
            '<div class="proof-label"><span>Verified donor</span><span>' + esc(donor.bloodGroup) + '</span></div>' +
            '<code>' + esc(donor.ref) + ' · ' + esc(donor.area) + ', ' + esc(donor.city) + '</code>' +
          '</div>' +
          '<div class="field-row">' +
            '<div class="field"><label for="don-date">Donation date</label><input class="input" id="don-date" name="date" type="date" max="' + BT.todayIso() + '" value="' + BT.todayIso() + '"></div>' +
            '<div class="field"><label for="don-ref">Event reference</label><input class="input" id="don-ref" name="eventRef" value="' + esc(nextRef) + '"></div>' +
          '</div>' +
          '<div class="form-note">' + icon('shield') + '<span>Only an authorised hospital or blood-bank account can commit this event. Duplicate references are rejected by the contract rule (TC-11).</span></div>' +
        '</form>',
      footer:
        '<span class="modal-note">Ledger event: DONATION_RECORDED</span>' +
        '<button class="btn btn-ghost" data-action="close-modal" type="button">Cancel</button>' +
        '<button class="btn btn-primary" type="submit" form="donation-form">' + icon('check') + 'Record donation</button>'
    });
  }

  function openContactRequest(ref) {
    var donor = BT.engine.findDonor(ref);
    if (!donor) return;
    BT.openModal({
      title: 'Consent-based contact request',
      subtitle: ref + ' · ' + BT.maskName(donor.name),
      icon: 'phone',
      tone: 'green',
      body:
        '<div class="success-banner">' +
          '<div class="sb-head">' + icon('check') + 'Request relayed to the donor</div>' +
          '<p>In a real deployment the donor, or the reviewing blood bank, receives this request and decides whether to share a reachable contact number.</p>' +
        '</div>' +
        '<div class="kv-grid">' +
          '<div class="kv"><span>Donor reference</span><strong>' + esc(donor.ref) + '</strong></div>' +
          '<div class="kv"><span>Blood group</span><strong>' + esc(donor.bloodGroup) + '</strong></div>' +
          '<div class="kv"><span>General area</span><strong>' + esc(donor.area) + ', ' + esc(donor.city) + '</strong></div>' +
          '<div class="kv"><span>Masked contact</span><strong>' + esc(BT.maskPhone(donor.phone)) + '</strong></div>' +
        '</div>' +
        '<div class="warning-strip" style="margin-top:13px">' + icon('alert') + '<span>This demonstration does not send messages or reveal the real number. All contact details are synthetic. Actual donation always requires the hospital’s medical screening and consent process.</span></div>',
      footer: '<span class="modal-note">Consent model · contact never published</span><button class="btn btn-primary" data-action="close-modal">Done</button>'
    });
  }

  function openReset() {
    BT.openModal({
      title: 'Reset the simulation?',
      subtitle: 'Restore the four seeded synthetic donors and the original ledger.',
      icon: 'refresh',
      body: '<p class="small muted">This clears local prototype state from this browser, including any test results and simulated tampering. No external data is affected.</p>',
      footer:
        '<button class="btn btn-ghost" data-action="close-modal" type="button">Cancel</button>' +
        '<button class="btn btn-danger" data-action="reset-confirm" type="button">' + icon('refresh') + 'Reset simulation</button>'
    });
  }

  function openSecurityDrillResult() {
    var drill = store.drill;
    BT.openModal({
      title: drill && drill.ok ? 'Unexpected success' : 'Unauthorised action blocked',
      subtitle: 'Simulated donor account · RBAC + contract rule',
      icon: drill && drill.ok ? 'alert' : 'shield',
      tone: drill && drill.ok ? 'amber' : 'green',
      body:
        '<div class="' + (drill && drill.ok ? 'warning-strip' : 'success-banner') + '">' +
          '<div class="sb-head">' + icon(drill && drill.ok ? 'alert' : 'check') + esc(drill ? drill.message : 'No drill has been run.') + '</div>' +
          (drill && !drill.ok ? '<p>Status remains Pending and the ledger event count is unchanged.</p>' : '') +
        '</div>' +
        (drill ? '<div class="kv-grid"><div class="kv"><span>Target</span><strong>' + esc(drill.ref) + '</strong></div><div class="kv"><span>Ledger events before / after</span><strong>' + drill.ledgerBefore + ' / ' + drill.ledgerAfter + '</strong></div></div>' : ''),
      footer: '<button class="btn btn-ghost" data-action="close-modal">Close</button>'
    });
  }

  function runSecurityDrill() {
    var target = BT.engine.state.donors.filter(function (d) { return d.status === 'PENDING'; })[0] || BT.engine.state.donors[0];
    if (!target) {
      BT.toast('Register a donor first to run the drill.', 'error');
      return;
    }
    var before = BT.engine.state.ledger.length;
    var result = BT.engine.verifyDonor(
      { role: 'donor', donorRef: target.ref, orgId: null, label: 'Donor account (unauthorised)' },
      target.ref
    );
    store.drill = {
      ok: result.ok,
      message: result.message,
      ledgerBefore: before,
      ledgerAfter: BT.engine.state.ledger.length,
      ref: target.ref
    };
    BT.render();
    BT.toast(
      result.ok ? 'Unexpected verification success.' : 'Donor self-verification blocked as expected.',
      result.ok ? 'error' : 'success',
      'Security drill'
    );
    openSecurityDrillResult();
  }

  function runAllTests() {
    store.testResults = {};
    BC.runAllTests().forEach(function (result) {
      store.testResults[result.id] = result;
    });
    store.testsAt = new Date().toISOString();
    BT.render();
    var passed = BC.TESTS.filter(function (t) { return store.testResults[t.id] && store.testResults[t.id].pass; }).length;
    BT.toast(passed + ' of ' + BC.TESTS.length + ' test cases passed.', passed === BC.TESTS.length ? 'success' : 'error', 'Test suite');
  }

  function runOneTest(id) {
    var result = BC.runTest(id);
    if (!result) return;
    store.testResults[id] = result;
    store.testsAt = new Date().toISOString();
    BT.render();
    BT.toast(result.id + ' ' + (result.pass ? 'passed' : 'failed') + '.', result.pass ? 'success' : 'error');
  }

  function resetSimulation() {
    try { localStorage.removeItem(LS_KEY); } catch (err) { /* ignore */ }
    BT.engine = BC.createEngine(BC.seedState());
    store.donorRef = BT.engine.state.donors[0] ? BT.engine.state.donors[0].ref : null;
    store.role = 'hospital';
    store.orgId = 'HOSP-A';
    store.tab = 'overview';
    store.regDraft = {};
    store.regErrors = {};
    store.regReceipt = null;
    store.search = { bloodGroup: '', city: '', area: '' };
    store.searchRan = false;
    store.ledgerQuery = '';
    store.ledgerType = 'all';
    store.ledgerOpen = null;
    store.integrityTarget = 'DNR-1001';
    store.testResults = {};
    store.testsAt = null;
    store.drill = null;
    BT.save();
    BT.render();
    BT.closeModal();
    BT.toast('Seeded synthetic data restored.', 'success', 'Simulation reset');
  }

  /* ---------------- form handlers ---------------- */

  function handleRegister(form) {
    var fd = new FormData(form);
    var consent = form.querySelector('[name="consent"]');
    var discoverable = form.querySelector('[name="discoverable"]');
    var data = {
      name: String(fd.get('name') || ''),
      bloodGroup: String(fd.get('bloodGroup') || ''),
      city: String(fd.get('city') || ''),
      area: String(fd.get('area') || ''),
      phone: String(fd.get('phone') || ''),
      email: String(fd.get('email') || ''),
      consent: !!(consent && consent.checked),
      discoverable: !!(discoverable && discoverable.checked)
    };

    var result = BT.engine.registerDonor(data);
    if (!result.ok) {
      store.regDraft = data;
      store.regErrors = result.errors || {};
      BT.render();
      BT.toast(result.message, 'error', 'Registration rejected');
      var first = document.querySelector('.field.invalid .input, .field.invalid .select, .check-field.invalid input');
      if (first) first.focus();
      return;
    }

    store.regDraft = {};
    store.regErrors = {};
    store.regReceipt = {
      ref: result.donor.ref,
      txId: result.event.txId,
      hash: result.donor.onChainHash,
      block: result.event.index,
      at: result.event.timestamp
    };
    store.donorRef = result.donor.ref;
    refreshAfterChange(result.message, 'success', 'Registration accepted');
  }

  function handleContactUpdate(form) {
    var fd = new FormData(form);
    var result = BT.engine.updateDonorContact(BT.currentActor(), store.donorRef, {
      phone: String(fd.get('phone') || ''),
      email: String(fd.get('email') || '')
    });
    if (!result.ok) {
      BT.toast(result.message, 'error', 'Update rejected');
      return;
    }
    refreshAfterChange(result.message, 'success', 'Contact updated');
  }

  function handleSearch(form) {
    var fd = new FormData(form);
    store.search = {
      bloodGroup: String(fd.get('bloodGroup') || ''),
      city: String(fd.get('city') || ''),
      area: String(fd.get('area') || '').trim()
    };
    store.searchRan = true;
    BT.render();
  }

  function handleLedgerFilter(form) {
    var fd = new FormData(form);
    store.ledgerQuery = String(fd.get('q') || '').trim();
    store.ledgerType = String(fd.get('type') || 'all');
    BT.render();
  }

  function handleReject(form) {
    var fd = new FormData(form);
    var ref = form.dataset.ref;
    var result = BT.engine.rejectVerification(BT.currentActor(), ref, String(fd.get('reason') || ''));
    if (!result.ok) {
      BT.toast(result.message, 'error', 'Rejection blocked');
      return;
    }
    BT.closeModal();
    BT.save();
    BT.render();
    BT.openReceipt(result, 'rejected');
    BT.toast(result.message, 'success', 'Rejection anchored');
  }

  function handleDonation(form) {
    var fd = new FormData(form);
    var ref = form.dataset.ref;
    var result = BT.engine.recordDonation(BT.currentActor(), ref, {
      eventRef: String(fd.get('eventRef') || ''),
      date: String(fd.get('date') || '')
    });
    if (!result.ok) {
      BT.toast(result.message, 'error', 'Donation rejected');
      return;
    }
    BT.closeModal();
    BT.save();
    BT.render();
    BT.openReceipt(result, 'donation');
    BT.toast(result.message, 'success', 'Donation recorded');
  }

  /* ---------------- event delegation ---------------- */

  function onClick(event) {
    var target = event.target.closest('[data-action]');
    if (!target) return;
    var action = target.dataset.action;

    if (action === 'overlay') {
      if (event.target === target) BT.closeModal();
      return;
    }

    if (action === 'set-role') {
      BT.setRole(target.dataset.role);
      return;
    }

    if (action === 'set-tab') {
      BT.setTab(target.dataset.tab);
      return;
    }

    if (action === 'goto') {
      var role = target.dataset.role;
      var tab = target.dataset.tab;
      if (role === 'donor' && !store.donorRef && BT.engine.state.donors[0]) {
        store.donorRef = BT.engine.state.donors[0].ref;
      }
      if (role) store.role = role;
      if (tab) store.tab = tab;
      var allowed = BT.allowedTabs().map(function (t) { return t.id; });
      if (allowed.indexOf(store.tab) === -1) store.tab = 'overview';
      BT.render();
      window.scrollTo(0, 0);
      return;
    }

    if (action === 'approve') {
      var approve = BT.engine.verifyDonor(BT.currentActor(), target.dataset.ref);
      if (!approve.ok) {
        BT.toast(approve.message, 'error', 'Verification blocked');
        return;
      }
      BT.save();
      BT.render();
      BT.openReceipt(approve, 'verified');
      BT.toast(approve.message, 'success', 'Verified & anchored');
      return;
    }

    if (action === 'reject-open') { openReject(target.dataset.ref); return; }
    if (action === 'donate-open') { openDonation(target.dataset.ref); return; }
    if (action === 'request-contact') { openContactRequest(target.dataset.ref); return; }
    if (action === 'close-modal') { BT.closeModal(); return; }
    if (action === 'reset-open') { openReset(); return; }
    if (action === 'reset-confirm') { resetSimulation(); return; }

    if (action === 'toggle-discoverable') {
      var donor = BT.engine.findDonor(target.dataset.ref);
      if (!donor) return;
      var update = BT.engine.updateDonorContact(BT.currentActor(), donor.ref, { discoverable: !donor.discoverable });
      if (!update.ok) {
        BT.toast(update.message, 'error', 'Update blocked');
        return;
      }
      refreshAfterChange(update.message, 'success', 'Visibility updated');
      return;
    }

    if (action === 'view-proof') {
      store.ledgerQuery = target.dataset.ref || '';
      store.ledgerType = 'all';
      store.ledgerOpen = null;
      store.tab = 'ledger';
      BT.render();
      window.scrollTo(0, 0);
      return;
    }

    if (action === 'toggle-block') {
      var index = Number(target.dataset.index);
      store.ledgerOpen = store.ledgerOpen === index ? null : index;
      BT.render();
      return;
    }

    if (action === 'security-drill') { runSecurityDrill(); return; }

    if (action === 'run-all-tests') { runAllTests(); return; }
    if (action === 'run-test') { runOneTest(target.dataset.id); return; }
    if (action === 'clear-tests') {
      store.testResults = {};
      store.testsAt = null;
      BT.render();
      return;
    }

    if (action === 'tamper') {
      var tampered = BT.engine.simulateTamper(target.dataset.ref);
      if (!tampered.ok) {
        BT.toast(tampered.message, 'error');
        return;
      }
      refreshAfterChange(tampered.message, 'warn', 'Off-chain record edited');
      return;
    }

    if (action === 'restore') {
      var restored = BT.engine.restoreTampered(target.dataset.ref);
      if (!restored.ok) {
        BT.toast(restored.message, 'error');
        return;
      }
      refreshAfterChange(restored.message, 'success', 'Record restored');
      return;
    }

    if (action === 'sample-search') {
      store.search = { bloodGroup: 'A+', city: 'Lahore', area: '' };
      store.searchRan = true;
      BT.setTab('search');
      return;
    }

    if (action === 'rerender') {
      BT.render();
      BT.toast('Integrity check recomputed.', 'info');
      return;
    }

    if (action === 'goto-donor') {
      store.role = 'donor';
      store.tab = 'donor';
      BT.render();
      return;
    }

    if (action === 'goto-hospital') {
      store.role = 'hospital';
      store.tab = 'hospital';
      BT.render();
      return;
    }
  }

  function onSubmit(event) {
    var form = event.target.closest('form[data-form]');
    if (!form) return;
    event.preventDefault();
    var kind = form.dataset.form;
    if (kind === 'register') handleRegister(form);
    else if (kind === 'update-contact') handleContactUpdate(form);
    else if (kind === 'search') handleSearch(form);
    else if (kind === 'ledger-filter') handleLedgerFilter(form);
    else if (kind === 'reject') handleReject(form);
    else if (kind === 'donation') handleDonation(form);
  }

  function onChange(event) {
    var target = event.target;
    var kind = target.dataset.select;
    if (kind === 'org') {
      store.orgId = target.value;
      BT.render();
    } else if (kind === 'donor-identity') {
      store.donorRef = target.value;
      BT.render();
    } else if (kind === 'tamper-target') {
      store.integrityTarget = target.value;
      BT.render();
    }
  }

  function onKeydown(event) {
    if (event.key === 'Escape') BT.closeModal();
  }

  /**
   * Deterministic states used to capture the Phase 02 illustrative figures.
   * Only active when the page is opened with ?demo=12.x, so normal use is
   * completely unaffected. Nothing here is saved to local storage.
   */
  function applyCaptureMode(demo) {
    document.body.classList.add('capture');

    function pendingDemo() {
      BT.engine = BC.createEngine({
        schema: 1,
        donors: [],
        ledger: [],
        nextDonorNumber: 1001,
        nextDonationNumber: 5001,
        tamperBackup: {}
      });
      return BT.engine.registerDonor(
        {
          name: 'Ayesha Khan',
          bloodGroup: 'A+',
          city: 'Lahore',
          area: 'Johar Town',
          phone: '+92 300 1234567',
          email: 'ayesha.k@example.test',
          consent: true,
          discoverable: true
        },
        BC.donorActor('DNR-1001')
      );
    }

    if (demo === '12.1') {
      store.role = 'admin';
      store.tab = 'overview';
      BT.render();
      var registry = document.querySelector('.registry-card');
      if (registry) {
        window.scrollTo(0, registry.getBoundingClientRect().top + window.scrollY - 24);
      }
      return;
    }

    if (demo === '12.2') {
      var reg = pendingDemo();
      store.regDraft = {};
      store.regErrors = {};
      store.regReceipt = {
        ref: reg.donor.ref,
        txId: reg.event.txId,
        hash: reg.donor.onChainHash,
        block: reg.event.index,
        at: reg.event.timestamp
      };
      store.donorRef = reg.donor.ref;
      store.role = 'donor';
      store.tab = 'donor';
      BT.render();
      window.scrollTo(0, 0);
      return;
    }

    if (demo === '12.3') {
      pendingDemo();
      store.role = 'hospital';
      store.orgId = 'HOSP-A';
      store.tab = 'hospital';
      BT.render();
      var verified = BT.engine.verifyDonor(BC.orgActor('HOSP-A'), 'DNR-1001');
      BT.render();
      BT.openReceipt(verified, 'verified');
      window.scrollTo(0, 0);
      return;
    }

    if (demo === '12.4') {
      store.role = 'hospital';
      store.tab = 'hospital';
      BT.render();
      runSecurityDrill();
      window.scrollTo(0, 0);
      return;
    }

    if (demo === '12.5' || demo === '12.5b') {
      store.role = 'patient';
      store.tab = 'search';
      store.search = demo === '12.5'
        ? { bloodGroup: 'A+', city: 'Lahore', area: '' }
        : { bloodGroup: 'AB-', city: 'Lahore', area: '' };
      store.searchRan = true;
      BT.render();
      window.scrollTo(0, 0);
      return;
    }

    if (demo === '12.6') {
      store.role = 'hospital';
      store.tab = 'hospital';
      BT.render();
      var donationEvent = BT.engine.state.ledger.filter(function (ev) {
        return ev.type === 'DONATION_RECORDED' && ev.payload.eventReference === 'DON-5001';
      })[0];
      if (donationEvent) {
        BT.openReceipt(
          { event: donationEvent, message: 'DON-5001 recorded for DNR-1001 by HOSP-A.' },
          'donation'
        );
      }
      window.scrollTo(0, 0);
      return;
    }
  }

  function boot() {
    var demo = null;
    try { demo = new URLSearchParams(window.location.search).get('demo'); } catch (err) { demo = null; }

    var state = null;
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) state = JSON.parse(raw);
    } catch (err) {
      state = null;
    }

    if (demo) state = BC.seedState();

    if (!state || !Array.isArray(state.donors) || !Array.isArray(state.ledger)) {
      state = BC.seedState();
    }
    if (!state.tamperBackup) state.tamperBackup = {};
    if (!state.nextDonorNumber) state.nextDonorNumber = 1005;
    if (!state.nextDonationNumber) state.nextDonationNumber = 5003;

    BT.engine = BC.createEngine(state);

    if (!store.donorRef || !BT.engine.findDonor(store.donorRef)) {
      store.donorRef = state.donors[0] ? state.donors[0].ref : null;
    }
    if (!BT.engine.findDonor(store.integrityTarget)) {
      store.integrityTarget = state.donors[0] ? state.donors[0].ref : 'DNR-1001';
    }

    document.addEventListener('click', onClick);
    document.addEventListener('submit', onSubmit);
    document.addEventListener('change', onChange);
    document.addEventListener('keydown', onKeydown);

    BT.render();

    if (demo) applyCaptureMode(demo);

    var resetButton = document.getElementById('reset-sim');
    if (resetButton) resetButton.addEventListener('click', openReset);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
