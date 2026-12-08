/*
 * BloodTrust — prototype views
 * Donor portal, hospital console, donor search, ledger, integrity and tests.
 */
(function () {
  'use strict';

  var BT = window.BT;
  var BC = window.BloodChain;
  var store = BT.store;
  var esc = BT.esc;
  var icon = BT.icon;

  function optionList(list, selected, placeholder) {
    var html = placeholder ? '<option value="">' + esc(placeholder) + '</option>' : '';
    html += list.map(function (value) {
      return '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(value) + '</option>';
    }).join('');
    return html;
  }

  function fieldError(errors, name) {
    return errors[name] ? '<span class="err">' + esc(errors[name]) + '</span>' : '';
  }

  function fieldClass(errors, name) {
    return 'field' + (errors[name] ? ' invalid' : '');
  }

  function eventTitle(ev) {
    var p = ev.payload || {};
    if (ev.type === 'DONOR_REGISTERED') return 'Registration submitted';
    if (ev.type === 'DONOR_VERIFIED') return 'Verified by ' + p.organizationID;
    if (ev.type === 'VERIFICATION_REJECTED') return 'Rejected by ' + p.organizationID;
    if (ev.type === 'DONATION_RECORDED') return 'Donation ' + p.eventReference + ' recorded';
    if (ev.type === 'DONOR_UPDATED') return 'Updated: ' + (p.changedFields || []).join(', ');
    return ev.type;
  }

  /* ------------------------------------------------------------------ */
  /* Donor portal                                                       */
  /* ------------------------------------------------------------------ */

  BT.views.donor = function () {
    var engine = BT.engine;
    var donor = store.donorRef ? engine.findDonor(store.donorRef) : null;
    var canEdit = store.role === 'donor';
    var draft = store.regDraft || {};
    var errors = store.regErrors || {};
    var receipt = store.regReceipt;

    var formCard;

    if (!canEdit) {
      formCard = '<section class="card">' +
        '<div class="section-title"><div><h2>Donor registration</h2><p>Only a donor session can submit a new registration.</p></div></div>' +
        '<div class="empty-state"><div class="empty-icon">' + icon('lock') + '</div><h3>Read-only oversight</h3><p>Switch the simulated session to <strong>Donor</strong> (top bar) to submit a registration or update contact settings. The records below remain visible for inspection.</p>' +
        '<div style="margin-top:14px"><button class="btn btn-primary btn-sm" data-action="set-role" data-role="donor">' + icon('user') + 'Switch to Donor session</button></div></div>' +
      '</section>';
    } else {
      formCard = '<section class="card">' +
        '<div class="section-title"><div><h2>New donor registration</h2><p>Required fields are validated before anything is stored.</p></div><span class="chip">' + icon('lock') + 'Off-chain profile</span></div>' +
        '<form class="form" data-form="register" novalidate>' +
          '<div class="' + fieldClass(errors, 'name') + '">' +
            '<label for="reg-name">Full name <span class="req">*</span></label>' +
            '<input class="input" id="reg-name" name="name" autocomplete="off" placeholder="e.g. Ayesha Khan" value="' + esc(draft.name || '') + '">' +
            fieldError(errors, 'name') +
          '</div>' +
          '<div class="field-row">' +
            '<div class="' + fieldClass(errors, 'bloodGroup') + '">' +
              '<label for="reg-group">Blood group <span class="req">*</span></label>' +
              '<select class="select" id="reg-group" name="bloodGroup">' + optionList(BT.BLOOD_GROUPS, draft.bloodGroup || '', 'Select a group') + '</select>' +
              fieldError(errors, 'bloodGroup') +
            '</div>' +
            '<div class="' + fieldClass(errors, 'city') + '">' +
              '<label for="reg-city">City <span class="req">*</span></label>' +
              '<select class="select" id="reg-city" name="city">' + optionList(BT.CITIES, draft.city || '', 'Select a city') + '</select>' +
              fieldError(errors, 'city') +
            '</div>' +
          '</div>' +
          '<div class="field-row">' +
            '<div class="' + fieldClass(errors, 'area') + '">' +
              '<label for="reg-area">General area <span class="req">*</span></label>' +
              '<input class="input" id="reg-area" name="area" autocomplete="off" placeholder="e.g. Johar Town" value="' + esc(draft.area || '') + '">' +
              fieldError(errors, 'area') +
            '</div>' +
            '<div class="' + fieldClass(errors, 'phone') + '">' +
              '<label for="reg-phone">Contact number <span class="req">*</span></label>' +
              '<input class="input" id="reg-phone" name="phone" autocomplete="off" inputmode="tel" placeholder="+92 300 1234567" value="' + esc(draft.phone || '') + '">' +
              fieldError(errors, 'phone') +
            '</div>' +
          '</div>' +
          '<div class="' + fieldClass(errors, 'email') + '">' +
            '<label for="reg-email">Email <span class="muted">(optional)</span></label>' +
            '<input class="input" id="reg-email" name="email" autocomplete="off" inputmode="email" placeholder="name@example.test" value="' + esc(draft.email || '') + '">' +
            fieldError(errors, 'email') +
          '</div>' +
          '<div class="' + (errors.consent ? 'check-field invalid' : 'check-field') + '">' +
            '<label class="check"><input type="checkbox" name="consent"' + (draft.consent ? ' checked' : '') + '> I confirm this is synthetic demo data and consent to a hospital or blood bank reviewing it for verification. <span class="req">*</span></label>' +
            (errors.consent ? '<div class="err" style="margin-top:4px">' + esc(errors.consent) + '</div>' : '') +
          '</div>' +
          '<label class="check"><input type="checkbox" name="discoverable"' + (draft.discoverable === false ? '' : ' checked') + '> Show my profile in verified donor search once approved.</label>' +
          '<div class="form-note">' + icon('info') + '<span>Use fictional details only. The name, phone number and email stay in the off-chain store; the ledger receives a pseudonymous reference and a SHA-256 record hash.</span></div>' +
          '<button class="btn btn-primary btn-block" type="submit">' + icon('plus') + 'Submit registration request</button>' +
        '</form>' +
      '</section>';
    }

    var receiptCard = '';
    if (receipt) {
      receiptCard = '<section class="card flat" style="padding:0">' +
        '<div class="success-banner" style="border-radius:15px">' +
          '<div class="sb-head">' + icon('check') + 'Registration accepted — Pending Verification</div>' +
          '<p>' + esc(receipt.ref) + ' has been created off-chain and a registration event was anchored at block #' + esc(receipt.block) + '.</p>' +
          '<div class="receipt-grid">' +
            '<div class="kv"><span>Donor reference</span><strong>' + esc(receipt.ref) + '</strong></div>' +
            '<div class="kv"><span>Transaction</span><strong class="mono">' + esc(receipt.txId) + '</strong></div>' +
          '</div>' +
          '<div class="info-line" style="color:#046c4e">' + icon('alert') + '<span>This profile is <strong>not searchable</strong> until an authorised organisation approves it.</span></div>' +
        '</div>' +
      '</section>';
    }

    var profileCard = '';
    if (!donor) {
      profileCard = '<section class="card"><div class="empty-state"><div class="empty-icon">' + icon('user') + '</div><h3>No donor selected</h3><p>Register a donor or choose an identity in the top bar to inspect a profile.</p></div></section>';
    } else {
      var latestHash = engine.latestHashFromLedger(donor.ref);
      var events = engine.eventsFor(donor.ref);
      var latestEvent = events[events.length - 1];
      var timeline = events.map(function (ev) {
        var tone = ev.type === 'DONOR_VERIFIED' || ev.type === 'DONATION_RECORDED' ? 'green' : ev.type === 'VERIFICATION_REJECTED' ? 'rose' : 'amber';
        return '<div class="tl-item"><span class="tl-dot ' + tone + '"></span><div class="tl-body"><strong>' + esc(eventTitle(ev)) + '</strong><span>' + esc(BT.formatDateTime(ev.timestamp)) + ' · ' + esc(ev.txId) + '</span></div></div>';
      }).join('');

      var searchNote = donor.status === 'VERIFIED'
        ? (donor.discoverable
            ? '<div class="info-line" style="color:var(--green)">' + icon('check') + '<span>Visible in verified search while discoverability is on.</span></div>'
            : '<div class="info-line warn">' + icon('eye') + '<span>Verified but not discoverable — hidden from emergency search by choice.</span></div>')
        : donor.status === 'REJECTED'
          ? '<div class="info-line bad">' + icon('alert') + '<span>Rejected profiles are excluded from search. Reason (off-chain): ' + esc(donor.rejectionReason || '—') + '</span></div>'
          : '<div class="info-line warn">' + icon('clock') + '<span>Pending profiles are excluded from verified search until a hospital approves them.</span></div>';

      var contactForm = canEdit
        ? '<form class="form" data-form="update-contact" style="margin-top:12px">' +
            '<div class="field-row">' +
              '<div class="field"><label for="upd-phone">Contact number</label><input class="input" id="upd-phone" name="phone" value="' + esc(donor.phone) + '"></div>' +
              '<div class="field"><label for="upd-email">Email</label><input class="input" id="upd-email" name="email" value="' + esc(donor.email) + '"></div>' +
            '</div>' +
            '<button class="btn btn-ghost btn-sm" type="submit">' + icon('refresh') + 'Save permitted contact fields</button>' +
            '<div class="field-hint">Blood group and identity evidence cannot be edited here; a change requires re-verification.</div>' +
          '</form>'
        : '<div class="form-note" style="margin-top:12px">' + icon('lock') + '<span>Switch to the donor session to update contact details or discoverability. Other roles can view but not edit this record.</span></div>';

      profileCard = '<section class="card">' +
        '<div class="profile-head">' +
          '<div class="avatar">' + esc(BT.initials(donor.name)) + '</div>' +
          '<div><h2>' + esc(canEdit ? donor.name : BT.maskName(donor.name)) + '</h2><div class="ref">' + esc(donor.ref) + ' · off-chain profile</div></div>' +
          BT.statusBadge(donor.status) +
        '</div>' +
        '<div class="kv-grid">' +
          '<div class="kv"><span>Blood group</span><strong>' + esc(donor.bloodGroup) + '</strong></div>' +
          '<div class="kv"><span>General area</span><strong>' + esc(donor.area) + ', ' + esc(donor.city) + '</strong></div>' +
          '<div class="kv"><span>Contact</span><strong>' + esc(canEdit ? donor.phone : BT.maskPhone(donor.phone)) + '</strong></div>' +
          '<div class="kv"><span>Registered</span><strong>' + esc(BT.formatDate(donor.createdAt)) + '</strong></div>' +
          '<div class="kv"><span>Verification</span><strong>' + (donor.verifiedBy ? esc(donor.verifiedBy) : 'Awaiting review') + '</strong></div>' +
          '<div class="kv"><span>Donations</span><strong>' + donor.donations.length + ' recorded</strong></div>' +
        '</div>' +
        searchNote +
        '<div class="switch-row" style="margin-top:12px">' +
          '<div class="switch-copy"><strong>Discoverable in verified search</strong><span>Donor-controlled visibility after approval</span></div>' +
          '<button class="switch ' + (donor.discoverable ? 'on' : '') + '" data-action="toggle-discoverable" data-ref="' + esc(donor.ref) + '" aria-label="Toggle discoverability" ' + (canEdit ? '' : 'disabled') + '></button>' +
        '</div>' +
        contactForm +
        '<div class="proof-box">' +
          '<div class="proof-label"><span>Latest ledger anchor</span><span>' + (latestEvent ? 'block #' + latestEvent.index : '—') + '</span></div>' +
          '<code>' + esc(latestHash || 'No on-chain hash yet') + '</code>' +
          '<div class="tx-row" style="margin-top:5px"><span class="dot"></span><span>' + esc(latestEvent ? latestEvent.txId : '—') + '</span><span style="margin-left:auto"><button class="link-btn" data-action="view-proof" data-ref="' + esc(donor.ref) + '">Inspect</button></span></div>' +
        '</div>' +
        '<div class="section-title" style="margin-top:16px"><div><h2 style="font-size:12px">Event history</h2><p>Append-only · ' + events.length + ' event(s)</p></div></div>' +
        '<div class="mini-timeline">' + (timeline || '<div class="empty-mini">No events.</div>') + '</div>' +
      '</section>';
    }

    var pendingHelp = '<section class="card tinted">' +
      '<div class="section-title"><div><h2>What “Pending” means</h2><p>Trust is established by an authorised reviewer, not by the donor.</p></div></div>' +
      '<div class="stack">' +
        '<div class="info-line">' + icon('file') + '<span>The donor submits identity and blood-group evidence off-chain. No clinical document is ever placed on the ledger.</span></div>' +
        '<div class="info-line">' + icon('hospital') + '<span>A hospital or blood-bank account reviews the evidence and calls the verification rule. A donor cannot approve its own profile.</span></div>' +
        '<div class="info-line">' + icon('cube') + '<span>On approval, the contract appends a DONOR_VERIFIED event containing the organisation ID, timestamp and record hash.</span></div>' +
        '<div class="info-line">' + icon('shield') + '<span>If the off-chain record is later edited directly, the recomputed hash no longer matches the anchored hash and the integrity check flags it.</span></div>' +
      '</div>' +
    '</section>';

    return '<div class="page">' +
      '<div class="page-head"><div><div class="eyebrow">Donor portal</div><h1>Register &amp; track a donor profile</h1><p class="lede">A donor can submit a profile, see its verification status and control discoverability. The profile remains invisible to emergency search until an authorised organisation verifies it.</p></div>' +
        '<div class="head-actions"><span class="chip">' + icon('lock') + 'Personal data stays off-chain</span><span class="chip">' + icon('user') + 'Self-service</span></div></div>' +
      receiptCard +
      '<div class="grid grid-2" style="align-items:start">' +
        '<div class="stack">' + formCard + '</div>' +
        '<div class="stack">' + profileCard + pendingHelp + '</div>' +
      '</div>' +
    '</div>';
  };

  /* ------------------------------------------------------------------ */
  /* Hospital console                                                   */
  /* ------------------------------------------------------------------ */

  BT.views.hospital = function () {
    var engine = BT.engine;
    var canAct = store.role === 'hospital';
    var orgId = canAct ? store.orgId : 'HOSP-A';
    var org = BT.ORGS.filter(function (o) { return o.id === orgId; })[0] || BT.ORGS[0];
    var pending = engine.state.donors.filter(function (d) { return d.status === 'PENDING'; });
    var verified = engine.state.donors.filter(function (d) { return d.status === 'VERIFIED'; });
    var decisions = engine.state.ledger.slice().reverse().filter(function (ev) {
      return ev.type === 'DONOR_VERIFIED' || ev.type === 'VERIFICATION_REJECTED' || ev.type === 'DONATION_RECORDED';
    }).slice(0, 6);

    var queue = pending.map(function (d) {
      return '<article class="review-card">' +
        '<div class="review-top"><span class="ref">' + esc(d.ref) + '</span>' + BT.statusBadge(d.status) + '</div>' +
        '<h3>' + esc(BT.maskName(d.name)) + '</h3>' +
        '<div class="review-meta">' + esc(d.bloodGroup) + ' · ' + esc(d.area) + ', ' + esc(d.city) + '</div>' +
        '<ul class="evidence">' +
          '<li>' + icon('check') + 'Identity document — protected off-chain</li>' +
          '<li>' + icon('check') + 'Blood-group evidence — protected off-chain</li>' +
          '<li class="pending">' + icon('clock') + 'Submitted ' + esc(BT.formatDateTime(d.createdAt)) + '</li>' +
        '</ul>' +
        '<div class="review-foot">' +
          '<span class="tiny muted">Reviewer: ' + esc(org.id) + '</span>' +
          '<div class="review-actions">' +
            '<button class="btn btn-ghost btn-sm" data-action="reject-open" data-ref="' + esc(d.ref) + '" ' + (canAct ? '' : 'disabled') + '>Reject</button>' +
            '<button class="btn btn-green btn-sm" data-action="approve" data-ref="' + esc(d.ref) + '" ' + (canAct ? '' : 'disabled') + '>' + icon('check') + 'Approve</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    var verifiedRows = verified.map(function (d) {
      return '<tr>' +
        '<td><span class="mono small">' + esc(d.ref) + '</span></td>' +
        '<td>' + esc(BT.maskName(d.name)) + '</td>' +
        '<td><span class="badge info">' + esc(d.bloodGroup) + '</span></td>' +
        '<td class="muted">' + esc(d.area) + ', ' + esc(d.city) + '</td>' +
        '<td class="muted">' + d.donations.length + '</td>' +
        '<td class="right"><button class="btn btn-ghost btn-sm" data-action="donate-open" data-ref="' + esc(d.ref) + '" ' + (canAct ? '' : 'disabled') + '>Record donation</button></td>' +
      '</tr>';
    }).join('');

    var decisionRows = decisions.map(function (ev) {
      return '<div class="activity">' + BT.eventChip(ev.type) + '<span class="act-ref">' + esc(ev.donorRef) + '</span><span class="act-actor">' + esc(ev.payload.organizationID || ev.actor) + '</span><span class="act-time">' + esc(BT.formatDateTime(ev.timestamp)) + '</span></div>';
    }).join('');

    var drill = store.drill;
    var drillHtml = '';
    if (drill) {
      drillHtml = '<div class="' + (drill.ok ? 'warning-strip' : 'warning-strip') + '" style="margin-top:10px">' + icon(drill.ok ? 'alert' : 'shield') +
        '<span><strong>' + (drill.ok ? 'Unexpected success' : 'Transaction rejected') + '.</strong> ' + esc(drill.message) +
        '<br><span class="tiny">Ledger events before: ' + drill.ledgerBefore + ' · after: ' + drill.ledgerAfter + ' — no verification event was added.</span></span></div>';
    }

    var readOnly = canAct ? '' :
      '<div class="warning-strip">' + icon('lock') + '<span><strong>Read-only oversight.</strong> A network-admin session cannot approve donors or record donations. Switch to the Hospital session to exercise the authorised path.</span></div>';

    return '<div class="page">' +
      '<div class="page-head"><div><div class="eyebrow">Hospital / blood-bank console</div><h1>Review, approve, anchor</h1><p class="lede">Authorised staff review pending profiles and commit verification or rejection events. The ledger binds each decision to the reviewer organisation, a timestamp and the record hash.</p></div>' +
        '<div class="head-actions"><span class="chip ' + (canAct ? 'chip-ok' : 'chip-warn') + '">' + icon(canAct ? 'check' : 'lock') + (canAct ? 'Verification role active' : 'Read-only session') + '</span><span class="chip">' + icon('hospital') + 'RBAC enforced</span></div></div>' +
      readOnly +
      '<div class="org-card">' +
        '<div class="org-avatar">' + esc(BT.initials(org.name)) + '</div>' +
        '<div><h2>' + esc(org.name) + '</h2><p>' + esc(org.id) + ' · ' + esc(org.node) + ' · ' + esc(org.type === 'bloodbank' ? 'Blood bank account' : 'Hospital account') + '</p></div>' +
        '<span class="badge verified">Authorised verifier</span>' +
        '<div class="org-key"><span>Simulated signing key fingerprint</span><code>' + esc(org.keyFingerprint) + '</code></div>' +
      '</div>' +
      '<div class="grid grid-2" style="align-items:start">' +
        '<section class="card">' +
          '<div class="section-title"><div><h2>Pending verification queue</h2><p>' + pending.length + ' profile(s) waiting for review.</p></div><span class="chip chip-warn">' + icon('clock') + 'Pending</span></div>' +
          (queue ? '<div class="review-grid">' + queue + '</div>' : '<div class="empty-mini">' + icon('check') + 'No pending profiles. New registrations will appear here.</div>') +
        '</section>' +
        '<div class="stack">' +
          '<section class="card">' +
            '<div class="section-title"><div><h2>Authorised donors</h2><p>Verified profiles eligible for donation records.</p></div><span class="chip chip-ok">' + icon('shield') + verified.length + ' verified</span></div>' +
            (verified.length ? '<div class="table-wrap"><table class="data"><thead><tr><th>Ref</th><th>Donor</th><th>Group</th><th>Area</th><th>Donations</th><th class="right">Action</th></tr></thead><tbody>' + verifiedRows + '</tbody></table></div>' : '<div class="empty-mini">No verified donors yet.</div>') +
          '</section>' +
          '<section class="card">' +
            '<div class="section-title"><div><h2>Security drill</h2><p>Prove the donor self-verification rule.</p></div><span class="chip">' + icon('shield') + 'RBAC</span></div>' +
            '<p class="small muted">Run a verification call using an ordinary donor account. The application and the contract-style rule must both reject it, leaving the ledger unchanged.</p>' +
            '<button class="btn btn-ghost btn-sm" data-action="security-drill" style="margin-top:9px">' + icon('alert') + 'Attempt verification as a donor</button>' +
            drillHtml +
          '</section>' +
        '</div>' +
      '</div>' +
      '<div class="grid grid-2" style="align-items:start">' +
        '<section class="card">' +
          '<div class="section-title"><div><h2>Recent decisions &amp; donations</h2><p>Shared audit trail across the consortium.</p></div><button class="link-btn" data-action="set-tab" data-tab="ledger">Explorer →</button></div>' +
          (decisionRows || '<div class="empty-mini">No decisions yet.</div>') +
        '</section>' +
        '<section class="card tinted">' +
          '<div class="section-title"><div><h2>Review guidance</h2><p>What the authorised reviewer is accountable for.</p></div></div>' +
          '<div class="stack">' +
            '<div class="info-line">' + icon('file') + '<span>Check identity and blood-group evidence through the organisation’s approved process; the ledger stores only a hash of the off-chain record.</span></div>' +
            '<div class="info-line">' + icon('shield') + '<span>A consensus receipt proves an authorised organisation submitted the event — it does not prove the blood group is medically correct.</span></div>' +
            '<div class="info-line">' + icon('clock') + '<span>Rejections are anchored too. The private reason stays off-chain, while the decision remains auditable.</span></div>' +
            '<div class="info-line warn">' + icon('alert') + '<span>Only synthetic records are used in this demonstration. Never enter real donor or patient data.</span></div>' +
          '</div>' +
        '</section>' +
      '</div>' +
    '</div>';
  };

  /* ------------------------------------------------------------------ */
  /* Donor search                                                       */
  /* ------------------------------------------------------------------ */

  BT.views.search = function () {
    var engine = BT.engine;
    var ran = store.searchRan;
    var filters = store.search;
    var results = ran ? engine.searchDonors(filters) : [];
    var canSearch = store.role !== 'admin';

    var cards = results.map(function (d) {
      var last = engine.eventsFor(d.ref).filter(function (e) { return e.type === 'DONOR_VERIFIED'; }).pop();
      return '<article class="donor-card">' +
        '<div class="donor-head">' +
          '<div class="blood-token">' + esc(d.bloodGroup) + '</div>' +
          '<div><h3>' + esc(BT.maskName(d.name)) + '</h3><div class="ref">' + esc(d.ref) + '</div></div>' +
          '<span class="badge verified">Verified</span>' +
        '</div>' +
        '<div class="donor-meta"><span>' + icon('pin') + esc(d.area) + ', ' + esc(d.city) + '</span><span>' + icon('activity') + d.donations.length + ' donation(s)</span></div>' +
        '<div class="proof-line"><span>on-chain proof</span><b>' + esc(last ? last.txId : '—') + '</b></div>' +
        '<div class="actions">' +
          '<button class="btn btn-primary btn-sm" data-action="request-contact" data-ref="' + esc(d.ref) + '">' + icon('phone') + 'Request contact</button>' +
          '<button class="btn btn-ghost btn-sm" data-action="view-proof" data-ref="' + esc(d.ref) + '">' + icon('eye') + 'Proof</button>' +
        '</div>' +
      '</article>';
    }).join('');

    var resultsHtml;
    if (!ran) {
      resultsHtml = '<div class="empty-state"><div class="empty-icon">' + icon('search') + '</div><h3>Search verified donors</h3><p>Choose a blood group and city above. Pending and rejected profiles are filtered out by the application rule, not just hidden in the interface.</p><div style="margin-top:14px"><button class="btn btn-ghost btn-sm" data-action="sample-search">' + icon('arrow') + 'Try the sample search: A+ in Lahore</button></div></div>';
    } else if (!results.length) {
      resultsHtml = '<div class="empty-state"><div class="empty-icon">' + icon('alert') + '</div><h3>No verified donors match</h3><p>No verified, discoverable record matches this blood group and location. The interface never falls back to pending or rejected profiles. Try A+ in Lahore to see the seeded verified donor.</p><div style="margin-top:14px"><button class="btn btn-ghost btn-sm" data-action="sample-search">Run sample search</button></div></div>';
    } else {
      resultsHtml = '<div class="donor-grid">' + cards + '</div>';
    }

    return '<div class="page">' +
      '<div class="page-head"><div><div class="eyebrow">Patient / family search</div><h1>Find a verified donor nearby</h1><p class="lede">Search by blood group, city and general area. Results contain verified, discoverable donors only — never pending, rejected or private profiles.</p></div><div class="head-actions"><span class="chip chip-ok">' + icon('shield') + 'Verified records only</span><span class="chip">' + icon('lock') + 'Contact stays private</span></div></div>' +
      '<section class="card search-panel">' +
        '<form class="search-form" data-form="search">' +
          '<div class="field"><label for="s-group">Blood group</label><select class="select" id="s-group" name="bloodGroup">' + optionList(BT.BLOOD_GROUPS, filters.bloodGroup, 'Any blood group') + '</select></div>' +
          '<div class="field"><label for="s-city">City</label><select class="select" id="s-city" name="city">' + optionList(BT.CITIES, filters.city, 'Any city') + '</select></div>' +
          '<div class="field"><label for="s-area">General area</label><input class="input" id="s-area" name="area" placeholder="e.g. Johar Town" value="' + esc(filters.area) + '"></div>' +
          '<button class="btn btn-primary search-submit" type="submit" ' + (canSearch ? '' : 'disabled') + '>' + icon('search') + 'Search donors</button>' +
        '</form>' +
        '<div class="warning-strip">' + icon('alert') + '<span><strong>Medical note:</strong> search only filters the recorded blood group. Compatibility, eligibility, current fitness and availability must be assessed by qualified medical staff. A blockchain flag is not medical clearance.</span></div>' +
      '</section>' +
      '<section class="card">' +
        '<div class="section-title"><div><h2>' + (ran ? results.length + ' verified match(es)' : 'Results') + '</h2><p>' + (ran ? 'Filtered by ' + esc([filters.bloodGroup || 'any group', filters.city || 'any city', filters.area || 'any area'].join(' · ')) : 'Only verified & discoverable profiles are ever returned.') + '</p></div>' +
          (ran ? '<span class="chip chip-ok">' + icon('check') + 'Unverified excluded</span>' : '<span class="chip">' + icon('lock') + 'Rule enforced in engine</span>') +
        '</div>' +
        resultsHtml +
      '</section>' +
      '<div class="grid grid-2" style="align-items:start">' +
        '<section class="card tinted"><div class="section-title"><div><h2>How contact works</h2><p>Consent-based, not a public phone book.</p></div></div>' +
          '<div class="stack">' +
            '<div class="info-line">' + icon('eye') + '<span>Search results show a masked display name, donor reference, blood group and general area — never a full address.</span></div>' +
            '<div class="info-line">' + icon('phone') + '<span>A contact request is relayed through the platform. The donor (or the reviewing blood bank) decides whether to share a reachable number.</span></div>' +
            '<div class="info-line">' + icon('refresh') + '<span>Discoverability and contact details can change over time; a verified record is a starting point, not a guarantee of availability.</span></div>' +
          '</div>' +
        '</section>' +
        '<section class="card"><div class="section-title"><div><h2>Search integrity</h2><p>What the prototype guarantees.</p></div></div>' +
          '<div class="stack">' +
            '<div class="switch-row"><div class="switch-copy"><strong>Verified status required</strong><span>Search filters on current status == VERIFIED</span></div><span class="badge verified">Yes</span></div>' +
            '<div class="switch-row"><div class="switch-copy"><strong>Discoverability required</strong><span>Donors can opt out at any time</span></div><span class="badge verified">Yes</span></div>' +
            '<div class="switch-row"><div class="switch-copy"><strong>Pending / rejected hidden</strong><span>Excluded by engine rule and covered by TC-09</span></div><span class="badge verified">Yes</span></div>' +
          '</div>' +
        '</section>' +
      '</div>' +
    '</div>';
  };

  /* ------------------------------------------------------------------ */
  /* Ledger explorer                                                    */
  /* ------------------------------------------------------------------ */

  BT.views.ledger = function () {
    var engine = BT.engine;
    var chain = engine.verifyChain();
    var query = store.ledgerQuery.trim().toLowerCase();
    var type = store.ledgerType || 'all';

    var events = engine.state.ledger.slice().reverse();
    if (type !== 'all') events = events.filter(function (ev) { return ev.type === type; });
    if (query) {
      events = events.filter(function (ev) {
        return (ev.txId + ' ' + (ev.donorRef || '') + ' ' + JSON.stringify(ev.payload)).toLowerCase().indexOf(query) !== -1;
      });
    }

    var typeOptions = [['all', 'All event types']].concat(Object.keys(BT.EVENT_META).map(function (key) { return [key, BT.EVENT_META[key].title]; }));
    var typeSelect = typeOptions.map(function (pair) {
      return '<option value="' + esc(pair[0]) + '"' + (pair[0] === type ? ' selected' : '') + '>' + esc(pair[1]) + '</option>';
    }).join('');

    var blocks = events.map(function (ev) {
      var open = store.ledgerOpen === ev.index;
      var payload = JSON.stringify(ev.payload, null, 2);
      var validators = (ev.validators || []).map(function (v) { return '<span>' + esc(v) + '</span>'; }).join('');
      return '<article class="block ' + (open ? 'open' : '') + '">' +
        '<button class="block-head" data-action="toggle-block" data-index="' + ev.index + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
          '<span class="block-index">#' + ev.index + '</span>' +
          BT.eventChip(ev.type) +
          '<span class="block-main"><code>' + esc(ev.txId) + '</code><span class="muted">' + esc(ev.donorRef || '') + '</span></span>' +
          '<span class="block-time">' + esc(BT.formatDateTime(ev.timestamp)) + '</span>' +
          '<span class="block-chev">' + icon('arrow') + '</span>' +
        '</button>' +
        (open ?
          '<div class="block-detail">' +
            '<div><div class="proof-label" style="font-size:9px;text-transform:uppercase;letter-spacing:.07em;color:var(--faint);font-weight:700;margin-bottom:5px">Anchored payload (no personal data)</div>' +
              '<pre class="payload">' + esc(payload) + '</pre>' +
            '</div>' +
            '<div class="hash-list">' +
              '<div class="hash-item"><span>Submitted by</span><code>' + esc(ev.actorLabel) + ' (' + esc(ev.actor) + ')</code></div>' +
              '<div class="hash-item"><span>Block hash</span><code>' + esc(ev.blockHash) + '</code></div>' +
              '<div class="hash-item"><span>Previous hash</span><code>' + esc(ev.prevHash) + '</code></div>' +
              '<div class="hash-item sig"><span>Simulated signature</span><code>' + esc(ev.signature) + '</code></div>' +
              '<div class="hash-item"><span>Validating nodes</span><div class="validator-chips">' + validators + '</div></div>' +
            '</div>' +
          '</div>' : '') +
      '</article>';
    }).join('');

    var privacy = engine.privacyAudit();

    return '<div class="page">' +
      '<div class="page-head"><div><div class="eyebrow">Ledger explorer</div><h1>Append-only audit trail</h1><p class="lede">Every verification, rejection, donation and permitted update becomes a hash-linked block. Expand a block to inspect the exact payload, the previous hash and the validators.</p></div>' +
        '<div class="head-actions"><span class="chip ' + (chain.valid ? 'chip-ok' : 'chip-bad') + '">' + icon(chain.valid ? 'check' : 'alert') + ' ' + (chain.valid ? 'Chain valid' : 'Chain broken') + '</span><span class="chip">' + icon('cube') + chain.blocks + ' blocks</span></div></div>' +
      '<div class="ledger-banner ' + (chain.valid ? '' : 'bad') + '">' +
        '<div class="lb-icon">' + icon(chain.valid ? 'shield' : 'alert') + '</div>' +
        '<div><h3>' + (chain.valid ? 'All block hashes and previous-hash links validate' : 'Chain validation failed at block #' + chain.brokenAt) + '</h3><p>' + (chain.valid ? 'Recomputed from genesis using the same hash function as the simulation.' : esc(chain.reason)) + '</p></div>' +
        '<div class="spacer"></div>' +
        '<span class="badge ' + (chain.valid ? 'verified' : 'rejected') + '">' + (chain.valid ? 'Verified' : 'Invalid') + '</span>' +
      '</div>' +
      '<section class="card">' +
        '<div class="section-title"><div><h2>Blocks</h2><p>' + events.length + ' of ' + engine.state.ledger.length + ' event(s) shown.</p></div>' +
          '<form class="filter-bar" data-form="ledger-filter">' +
            '<input class="input" name="q" placeholder="Filter by donor ref, tx or payload" value="' + esc(store.ledgerQuery) + '">' +
            '<select class="select" name="type">' + typeSelect + '</select>' +
            '<button class="btn btn-ghost btn-sm" type="submit">' + icon('search') + 'Filter</button>' +
          '</form>' +
        '</div>' +
        (blocks ? '<div class="block-list">' + blocks + '</div>' : '<div class="empty-mini">' + icon('search') + 'No blocks match this filter.</div>') +
      '</section>' +
      '<div class="grid grid-2" style="align-items:start">' +
        '<section class="card"><div class="section-title"><div><h2>Privacy audit</h2><p>' + esc(privacy.note) + '</p></div><span class="chip ' + (privacy.ok ? 'chip-ok' : 'chip-bad') + '">' + icon(privacy.ok ? 'check' : 'alert') + (privacy.ok ? 'Clean' : 'Flagged') + '</span></div>' +
          (privacy.ok
            ? '<div class="info-line" style="color:var(--green)">' + icon('lock') + '<span>No donor name, phone number or email appears in any on-chain payload. Blood group and general area are included as approved search metadata.</span></div>'
            : '<div class="warning-strip">' + icon('alert') + '<span>' + privacy.violations.map(function (v) { return esc(v.ref + ' — ' + v.field); }).join(', ') + '</span></div>') +
          '<div class="proof-box"><div class="proof-label"><span>On-chain fields only</span></div><code>eventType · donorReference · organizationID · verificationStatus · recordHash · timestamp · eventReference</code></div>' +
        '</section>' +
        '<section class="card tinted"><div class="section-title"><div><h2>Consensus simulation</h2><p>Conceptual permissioned BFT-style validation.</p></div><span class="chip">' + icon('network') + '4 nodes</span></div>' +
          '<div class="node-list">' + BT.NETWORK_NODES.map(function (node) {
            return '<div class="node-row"><span class="node-id">' + esc(node.id.replace('NODE-', '')) + '</span><span class="node-name">' + esc(node.name) + '</span><span class="online"></span><span class="node-role">' + esc(node.role) + '</span></div>';
          }).join('') + '</div>' +
          '<div class="info-line">' + icon('info') + '<span>A transaction is signed by the submitting organisation, checked against network membership and role rules, then committed with three validator acknowledgements. Exact production consensus depends on the chosen platform.</span></div>' +
        '</section>' +
      '</div>' +
    '</div>';
  };

  /* ------------------------------------------------------------------ */
  /* Integrity                                                          */
  /* ------------------------------------------------------------------ */

  BT.views.integrity = function () {
    var engine = BT.engine;
    var rows = engine.integrityCheck();
    var okCount = rows.filter(function (r) { return r.ok; }).length;
    var allOk = okCount === rows.length;

    var target = engine.findDonor(store.integrityTarget) || rows.length ? (engine.findDonor(store.integrityTarget) || engine.state.donors[0]) : null;
    var targetOptions = engine.state.donors.map(function (d) {
      return '<option value="' + esc(d.ref) + '"' + (target && d.ref === target.ref ? ' selected' : '') + '>' + esc(d.ref) + ' · ' + esc(BT.maskName(d.name)) + ' (' + esc(d.status.toLowerCase()) + ')</option>';
    }).join('');
    var backup = target ? engine.state.tamperBackup[target.ref] : null;

    var tableRows = rows.map(function (row) {
      return '<tr>' +
        '<td><span class="mono small">' + esc(row.ref) + '</span></td>' +
        '<td>' + esc(BT.maskName(row.name)) + '<div class="tiny muted">Current group: ' + esc(row.bloodGroup) + '</div></td>' +
        '<td><code class="hash-cell">' + esc(BT.shortHash(row.stored, 16)) + '</code></td>' +
        '<td><code class="hash-cell">' + esc(BT.shortHash(row.computed, 16)) + '</code></td>' +
        '<td>' + (row.ok
          ? '<span class="match-ok">' + icon('check') + 'Match</span>'
          : '<span class="match-bad">' + icon('alert') + 'Mismatch</span>') + '</td>' +
      '</tr>';
    }).join('');

    return '<div class="page">' +
      '<div class="page-head"><div><div class="eyebrow">Integrity &amp; tamper detection</div><h1>Does the record still match the ledger?</h1><p class="lede">At verification time the application hashes the off-chain record and anchors the hash on-chain. Recomputing the hash later reveals any direct edit that bypassed the application.</p></div>' +
        '<div class="head-actions"><span class="chip ' + (allOk ? 'chip-ok' : 'chip-bad') + '">' + icon(allOk ? 'check' : 'alert') + okCount + '/' + rows.length + ' hashes match</span></div></div>' +
      '<div class="verify-banner ' + (allOk ? '' : 'bad') + '">' +
        '<div class="vb-icon">' + icon(allOk ? 'shield' : 'alert') + '</div>' +
        '<div><h3>' + (allOk ? 'All off-chain records match their latest ledger anchor' : (rows.length - okCount) + ' record(s) differ from the anchored hash') + '</h3><p>' + (allOk ? 'Run the simulated edit below to see the detector work, then restore the record.' : 'A mismatch means the off-chain database was changed without an authorised ledger event. Use the Integrity tab to investigate or restore the demo record.') + '</p></div>' +
        '<div class="spacer"></div><button class="btn btn-ghost btn-sm" data-action="rerender">' + icon('refresh') + 'Re-run check</button>' +
      '</div>' +
      '<div class="grid grid-2" style="align-items:start">' +
        '<section class="card">' +
          '<div class="section-title"><div><h2>Hash comparison</h2><p>Stored value comes from the latest ledger event; computed value comes from the live off-chain record.</p></div></div>' +
          '<div class="table-wrap"><table class="data"><thead><tr><th>Donor</th><th>Profile</th><th>On-chain hash</th><th>Computed hash</th><th>Status</th></tr></thead><tbody>' + tableRows + '</tbody></table></div>' +
          '<div class="info-line">' + icon('info') + '<span>A SHA-256 record hash is a digital fingerprint. It helps detect changes; it does not hide the data, which is why personal details are never put on-chain.</span></div>' +
        '</section>' +
        '<div class="stack">' +
          '<section class="card">' +
            '<div class="section-title"><div><h2>Simulate a database edit</h2><p>Bypass the application and change the off-chain phone number and blood group.</p></div></div>' +
            (target ? '<div class="tamper-card">' +
              '<h3>' + icon('alert') + 'Direct off-chain edit</h3>' +
              '<p>This simulates an attacker or careless administrator writing directly to the database. No ledger event is created, so the anchored hash cannot change.</p>' +
              '<div class="field" style="margin-top:9px"><label for="tamper-target">Target profile</label><select class="select" id="tamper-target" data-select="tamper-target">' + targetOptions + '</select></div>' +
              '<div class="tamper-current"><span>Phone: <strong>' + esc(target.phone) + '</strong></span><span>Group: <strong>' + esc(target.bloodGroup) + '</strong></span></div>' +
              '<div class="row" style="margin-top:11px">' +
                '<button class="btn btn-danger btn-sm" data-action="tamper" data-ref="' + esc(target.ref) + '" ' + (backup ? 'disabled' : '') + '>' + icon('alert') + 'Tamper with ' + esc(target.ref) + '</button>' +
                (backup ? '<button class="btn btn-ghost btn-sm" data-action="restore" data-ref="' + esc(target.ref) + '">' + icon('refresh') + 'Restore record</button>' : '') +
              '</div>' +
              (backup ? '<div class="warning-strip" style="margin-top:10px">' + icon('alert') + '<span>The record was edited. Check the hash comparison — the computed hash no longer matches the ledger anchor, while the chain itself still validates.</span></div>' : '') +
            '</div>' : '<div class="empty-mini">No donor records available.</div>') +
          '</section>' +
          '<section class="card tinted">' +
            '<div class="section-title"><div><h2>Why this matters</h2><p>Integrity is not the same as truth.</p></div></div>' +
            '<div class="stack">' +
              '<div class="info-line">' + icon('check') + '<span>A matching hash shows the off-chain record has not changed since the latest anchored event.</span></div>' +
              '<div class="info-line">' + icon('alert') + '<span>A mismatch does not prove fraud by itself; it signals that an authorised correction or investigation is required.</span></div>' +
              '<div class="info-line">' + icon('file') + '<span>Corrections should be new ledger events (append-only), never silent overwrites of history.</span></div>' +
              '<div class="info-line">' + icon('user') + '<span>Permitted contact updates flow through the app and append a DONOR_UPDATED event, so the hash stays consistent.</span></div>' +
            '</div>' +
          '</section>' +
        '</div>' +
      '</div>' +
    '</div>';
  };

  /* ------------------------------------------------------------------ */
  /* Test suite                                                         */
  /* ------------------------------------------------------------------ */

  BT.views.tests = function () {
    var results = store.testResults || {};
    var passed = BT.TESTS.filter(function (t) { return results[t.id] && results[t.id].pass; }).length;
    var ranCount = BT.TESTS.filter(function (t) { return !!results[t.id]; }).length;
    var pct = Math.round((passed / BT.TESTS.length) * 100);

    var cards = BT.TESTS.map(function (test) {
      var res = results[test.id];
      return '<div class="test-card ' + (res ? 'ran ' + (res.pass ? 'pass' : 'fail') : '') + '">' +
        '<div class="test-id">' + esc(test.id) + '</div>' +
        '<div><h4>' + esc(test.title) + '</h4><div class="test-scenario">' + esc(test.scenario) + '</div><div class="test-expected">Expected: ' + esc(test.expected) + '</div></div>' +
        '<div class="test-result ' + (res ? (res.pass ? 'pass' : 'fail') : '') + '"><span class="tr-dot"></span>' + (res ? (res.pass ? 'Pass' : 'Fail') + ' · ' + res.ms + ' ms' : 'Not run') + '</div>' +
        '<div class="test-actions"><button class="btn btn-ghost btn-sm" data-action="run-test" data-id="' + esc(test.id) + '">Run</button></div>' +
        (res ? '<div class="test-actual">Actual: ' + esc(res.actual) + '</div>' : '') +
      '</div>';
    }).join('');

    return '<div class="page">' +
      '<div class="page-head"><div><div class="eyebrow">Phase 02 evaluation</div><h1>Executable test plan</h1><p class="lede">All twelve test cases from the design document run against a fresh, sandboxed copy of the seeded ledger. Your demo data is never modified by a test run.</p></div>' +
        '<div class="head-actions"><span class="chip">' + icon('flask') + 'TC-01 → TC-12</span><span class="chip">' + icon('shield') + 'Sandboxed state</span></div></div>' +
      '<div class="test-summary">' +
        '<div class="score-ring" style="--score:' + pct + '%"><span>' + passed + '/' + BT.TESTS.length + '</span></div>' +
        '<div><h2>' + (ranCount === 0 ? 'No tests executed yet' : passed === BT.TESTS.length ? 'All test cases pass' : passed + ' of ' + BT.TESTS.length + ' test cases pass') + '</h2>' +
          '<p>' + (ranCount === 0 ? 'Run the suite to validate registration, RBAC, search filtering, integrity detection and duplicate protection.' : ranCount + ' executed · ' + passed + ' passed · ' + (ranCount - passed) + ' failed · last run ' + esc(store.testsAt ? BT.formatDateTime(store.testsAt) : '—')) + '</p></div>' +
        '<div class="spacer"></div>' +
        '<span class="chip">' + icon('check') + 'Expected results from the design document</span>' +
        '<button class="btn btn-primary" data-action="run-all-tests">' + icon('flask') + 'Run all 12 tests</button>' +
      '</div>' +
      '<section class="card">' +
        '<div class="section-title"><div><h2>Test cases</h2><p>Each case calls the same engine methods the interface uses.</p></div><div class="row"><button class="link-btn" data-action="clear-tests">Clear results</button></div></div>' +
        '<div class="test-list">' + cards + '</div>' +
      '</section>' +
      '<div class="grid grid-2" style="align-items:start">' +
        '<section class="card tinted"><div class="section-title"><div><h2>Evaluation measures</h2><p>How success is judged.</p></div></div>' +
          '<div class="stack">' +
            '<div class="switch-row"><div class="switch-copy"><strong>Access control</strong><span>Unauthorised verification and donation attempts rejected</span></div><span class="badge verified">TC-05 · TC-06</span></div>' +
            '<div class="switch-row"><div class="switch-copy"><strong>Search filtering</strong><span>No pending or rejected profile in verified results</span></div><span class="badge verified">TC-07 · TC-09</span></div>' +
            '<div class="switch-row"><div class="switch-copy"><strong>Integrity</strong><span>Altered off-chain record produces a hash mismatch</span></div><span class="badge verified">TC-10</span></div>' +
            '<div class="switch-row"><div class="switch-copy"><strong>Validation</strong><span>Missing fields and invalid blood groups rejected</span></div><span class="badge verified">TC-02 · TC-03</span></div>' +
          '</div>' +
        '</section>' +
        '<section class="card"><div class="section-title"><div><h2>Honest scope</h2><p>What this run does and does not prove.</p></div><span class="chip">' + icon('info') + 'Academic</span></div>' +
          '<div class="info-line">' + icon('check') + '<span>The results demonstrate the implemented business rules and simulation logic, not a deployed blockchain network or hospital integration.</span></div>' +
          '<div class="info-line">' + icon('alert') + '<span>Consensus is modelled in-process; there is no real distributed validator set, smart-contract VM or production key management.</span></div>' +
          '<div class="info-line">' + icon('file') + '<span>All identities, blood groups, locations, dates and evidence are synthetic and must remain so.</span></div>' +
          '<div class="form-note" style="margin-top:11px">' + icon('info') + '<span>See the README for the mapping between each feature and the Phase 02 requirements.</span></div>' +
        '</section>' +
      '</div>' +
    '</div>';
  };
})();
