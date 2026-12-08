/*
 * BloodTrust — prototype UI core
 * Shared helpers, simulated session, shell, overview and dialogs.
 * All data is synthetic; this is an academic simulation only.
 */
(function () {
  'use strict';

  var BC = window.BloodChain;
  var BT = (window.BT = window.BT || {});

  BT.BLOOD_GROUPS = BC.BLOOD_GROUPS;
  BT.CITIES = BC.CITIES;
  BT.STATUS = BC.STATUS;
  BT.ORGS = BC.ORGS;
  BT.NETWORK_NODES = BC.NETWORK_NODES;
  BT.TESTS = BC.TESTS;

  var LS_KEY = 'bloodtrust.prototype.v1';

  BT.store = {
    role: 'hospital',
    orgId: 'HOSP-A',
    donorRef: null,
    tab: 'overview',
    regDraft: {},
    regErrors: {},
    regReceipt: null,
    search: { bloodGroup: '', city: '', area: '' },
    searchRan: false,
    ledgerQuery: '',
    ledgerType: 'all',
    ledgerOpen: null,
    integrityTarget: 'DNR-1001',
    testResults: {},
    testsAt: null,
    drill: null
  };
  var store = BT.store;

  BT.views = {};

  var NAV = [
    { id: 'overview', label: 'Overview', icon: 'grid', roles: ['donor', 'hospital', 'patient', 'admin'] },
    { id: 'donor', label: 'Donor Portal', icon: 'user', roles: ['donor', 'admin'] },
    { id: 'hospital', label: 'Hospital Console', icon: 'hospital', roles: ['hospital', 'admin'] },
    { id: 'search', label: 'Find Donors', icon: 'search', roles: ['donor', 'hospital', 'patient', 'admin'] },
    { id: 'ledger', label: 'Ledger Explorer', icon: 'cube', roles: ['donor', 'hospital', 'patient', 'admin'] },
    { id: 'integrity', label: 'Integrity Check', icon: 'shield', roles: ['hospital', 'admin'] },
    { id: 'tests', label: 'Test Suite', icon: 'flask', roles: ['hospital', 'admin'] }
  ];

  var ROLES = [
    { id: 'donor', label: 'Donor' },
    { id: 'hospital', label: 'Hospital' },
    { id: 'patient', label: 'Patient / Family' },
    { id: 'admin', label: 'Network Admin' }
  ];

  var FEATURES = [
    ['Donor registration & validation', 'Required fields, blood-group list, phone format and consent are checked before a request is accepted.'],
    ['Pending-until-verified workflow', 'Every new profile starts as Pending and is deliberately excluded from emergency search.'],
    ['Authorised hospital verification', 'Only approved hospital or blood-bank accounts can approve or reject a submitted profile.'],
    ['On-chain verification event', 'Status, organisation ID, timestamp and the off-chain record hash are anchored to the ledger.'],
    ['Verified donor search', 'Filter by blood group, city and general area across verified, discoverable donors only.'],
    ['Unverified profiles excluded', 'Pending, rejected and non-discoverable profiles never appear in verified search results.'],
    ['Donation recording', 'Authorised organisations add donation events; duplicate event references are rejected.'],
    ['Role-based access control', 'Donor, hospital, patient and admin sessions with guarded actions and ledger-level checks.'],
    ['Tamper-evident integrity check', 'Recomputes every off-chain record hash and flags mismatches against the ledger anchor.'],
    ['Append-only audit trail', 'Hash-linked blocks, transaction IDs and a searchable ledger explorer for every event.'],
    ['Privacy by design', 'Personal details stay off-chain; only minimal metadata, references and hashes are anchored.'],
    ['12-case automated evaluation', 'The Phase 02 test plan (TC-01 → TC-12) runs against a sandboxed copy of the ledger.']
  ];

  var EVENT_META = {
    DONOR_REGISTERED: { label: 'DONOR_REGISTERED', cls: 'register', title: 'Donor registered' },
    DONOR_VERIFIED: { label: 'DONOR_VERIFIED', cls: 'verify', title: 'Donor verified' },
    VERIFICATION_REJECTED: { label: 'VERIFICATION_REJECTED', cls: 'reject', title: 'Verification rejected' },
    DONATION_RECORDED: { label: 'DONATION_RECORDED', cls: 'donate', title: 'Donation recorded' },
    DONOR_UPDATED: { label: 'DONOR_UPDATED', cls: 'update', title: 'Donor record updated' }
  };

  var ICONS = {
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    hospital: '<path d="M4 21V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13"/><path d="M2 21h20"/><path d="M12 8v6"/><path d="M9 11h6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    cube: '<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
    flask: '<path d="M9 3h6"/><path d="M10 3v5.2a2 2 0 0 1-.4 1.2L5 19a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-4.6-9.6a2 2 0 0 1-.4-1.2V3"/><path d="M7 16h10"/>',
    check: '<path d="m20 6-11 11-5-5"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    alert: '<path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1"/><path d="M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 3v6h-6"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    lock: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
    key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 9-9"/><path d="m17 4 3 3"/><path d="m14 7 3 3"/>',
    activity: '<path d="M22 12h-4l-3 8L9 4l-3 8H2"/>',
    network: '<circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M12 7.5v4"/><path d="m10.5 12.5-4 5"/><path d="m13.5 12.5 4 5"/>',
    droplet: '<path d="M12 2.7S5.5 9.9 5.5 14.4a6.5 6.5 0 0 0 13 0C18.5 9.9 12 2.7 12 2.7Z"/>'
  };

  function esc(value) {
    return String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function icon(name) {
    var path = ICONS[name] || ICONS.info;
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  function statusBadge(status) {
    if (status === 'VERIFIED') return '<span class="badge verified">Verified</span>';
    if (status === 'REJECTED') return '<span class="badge rejected">Rejected</span>';
    if (status === 'PENDING') return '<span class="badge pending">Pending</span>';
    return '<span class="badge neutral">' + esc(status) + '</span>';
  }

  function eventChip(type) {
    var meta = EVENT_META[type] || { label: type, cls: '' };
    return '<span class="event-chip ' + meta.cls + '">' + esc(meta.label) + '</span>';
  }

  function maskName(name) {
    var parts = String(name || '').trim().split(/\s+/);
    if (!parts[0]) return 'Unknown';
    if (parts.length === 1) return parts[0];
    return parts[0] + ' ' + parts[parts.length - 1].charAt(0) + '.';
  }

  function initials(name) {
    return String(name || '?')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(function (p) { return p.charAt(0).toUpperCase(); })
      .join('');
  }

  function formatDateTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  }

  function formatDate(value) {
    var d = new Date(value);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function shortHash(hash, size) {
    if (!hash) return '—';
    size = size || 10;
    if (hash.length <= size + 6) return hash;
    return hash.slice(0, size) + '…' + hash.slice(-4);
  }

  function maskPhone(phone) {
    var digits = String(phone || '').replace(/\D/g, '');
    if (digits.length < 4) return '••••';
    return '•••• •••• ' + digits.slice(-2);
  }

  function todayIso() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function allowedTabs() {
    return NAV.filter(function (item) { return item.roles.indexOf(store.role) !== -1; });
  }

  function currentOrg() {
    if (store.role === 'hospital') {
      return BT.ORGS.filter(function (o) { return o.id === store.orgId; })[0] || null;
    }
    if (store.role === 'admin') {
      return BT.ORGS.filter(function (o) { return o.id === 'NETADMIN'; })[0] || null;
    }
    return null;
  }

  function currentActor() {
    if (store.role === 'hospital') return BC.orgActor(store.orgId);
    if (store.role === 'donor') return BC.donorActor(store.donorRef);
    if (store.role === 'admin') return BC.orgActor('NETADMIN');
    return { role: 'patient', label: 'Patient / family' };
  }

  function setRole(role) {
    store.role = role;
    if (role === 'hospital') {
      var org = BT.ORGS.filter(function (o) { return o.id === store.orgId; })[0];
      if (!org || (org.type !== 'hospital' && org.type !== 'bloodbank')) store.orgId = 'HOSP-A';
    }
    if (role === 'donor' && !store.donorRef) {
      var first = BT.engine && BT.engine.state.donors[0];
      if (first) store.donorRef = first.ref;
    }
    var ids = allowedTabs().map(function (t) { return t.id; });
    if (ids.indexOf(store.tab) === -1) store.tab = 'overview';
    BT.render();
    window.scrollTo(0, 0);
  }

  function setTab(tab) {
    var ids = allowedTabs().map(function (t) { return t.id; });
    if (ids.indexOf(tab) === -1) return;
    store.tab = tab;
    BT.render();
    window.scrollTo(0, 0);
  }

  function renderNav() {
    var nav = document.getElementById('nav-list');
    if (!nav) return;
    nav.innerHTML = allowedTabs().map(function (item) {
      var count = '';
      if (item.id === 'hospital' && store.role === 'hospital' && BT.engine) {
        var pending = BT.engine.state.donors.filter(function (d) { return d.status === 'PENDING'; }).length;
        if (pending) count = '<span class="nav-count">' + pending + '</span>';
      }
      return '<button class="nav-item ' + (store.tab === item.id ? 'active' : '') + '" data-action="set-tab" data-tab="' + item.id + '">' +
        icon(item.icon) + '<span>' + esc(item.label) + '</span>' + count + '</button>';
    }).join('');
  }

  function renderTopbar() {
    var rs = document.getElementById('role-switch');
    if (rs) {
      rs.innerHTML = ROLES.map(function (role) {
        return '<button class="role-btn ' + (store.role === role.id ? 'active' : '') + '" data-action="set-role" data-role="' + role.id + '"><span class="tiny-dot"></span>' + esc(role.label) + '</button>';
      }).join('');
    }

    var right = document.getElementById('topbar-right');
    if (!right) return;
    var html = '';

    if (store.role === 'hospital') {
      var options = BT.ORGS.filter(function (o) { return o.type === 'hospital' || o.type === 'bloodbank'; })
        .map(function (o) {
          return '<option value="' + esc(o.id) + '"' + (o.id === store.orgId ? ' selected' : '') + '>' + esc(o.id) + ' · ' + esc(o.name) + '</option>';
        }).join('');
      html += '<div class="context-select"><span>Organisation</span><select data-select="org" aria-label="Acting organisation">' + options + '</select></div>';
    } else if (store.role === 'donor') {
      var donors = BT.engine ? BT.engine.state.donors : [];
      var donorOptions = donors.map(function (d) {
        return '<option value="' + esc(d.ref) + '"' + (d.ref === store.donorRef ? ' selected' : '') + '>' + esc(d.ref) + ' · ' + esc(maskName(d.name)) + ' (' + esc(d.status.charAt(0) + d.status.slice(1).toLowerCase()) + ')</option>';
      }).join('');
      html += '<div class="context-select"><span>Acting as</span><select data-select="donor-identity" aria-label="Acting donor">' + donorOptions + '</select></div>';
    } else if (store.role === 'patient') {
      html += '<span class="chip">' + icon('search') + ' Search-only session</span>';
    } else if (store.role === 'admin') {
      html += '<span class="chip">' + icon('key') + ' Governance session</span>';
    }

    if (BT.engine) {
      var chain = BT.engine.verifyChain();
      var flags = BT.engine.integrityCheck().filter(function (r) { return !r.ok; }).length;
      html += '<span class="status-pill ' + (chain.valid ? '' : 'bad') + '"><i></i>Ledger ' + (chain.valid ? 'valid' : 'invalid') + '</span>';
      html += '<span class="status-pill ' + (flags ? 'warn' : '') + '"><i></i>' + (flags ? flags + ' hash flag' + (flags > 1 ? 's' : '') : 'Hashes match') + '</span>';
    }

    html += '<button class="btn btn-ghost btn-sm" data-action="reset-open" title="Reset this simulation" aria-label="Reset simulation">' + icon('refresh') + '</button>';

    right.innerHTML = html;
  }

  function render() {
    if (!BT.engine) return;
    var ids = allowedTabs().map(function (t) { return t.id; });
    if (ids.indexOf(store.tab) === -1) store.tab = 'overview';
    renderNav();
    renderTopbar();
    var view = document.getElementById('view');
    if (!view) return;
    var fn = BT.views[store.tab];
    view.innerHTML = fn ? fn() : '<div class="card">View unavailable.</div>';
  }

  function save() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(BT.engine.state));
    } catch (err) {
      /* storage may be unavailable; simulation still works in memory */
    }
  }

  function toast(message, kind, title) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = '<div>' + (title ? '<strong>' + esc(title) + '</strong>' : '') + esc(message) + '</div>';
    root.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity .25s';
      setTimeout(function () { el.remove(); }, 280);
    }, 4800);
  }

  function openModal(opts) {
    var root = document.getElementById('modal-root');
    if (!root) return;
    var body = opts.body || '';
    var footer = opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '';
    root.innerHTML =
      '<div class="modal-overlay" data-action="overlay">' +
        '<div class="modal ' + (opts.wide ? 'wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.title) + '">' +
          '<div class="modal-head">' +
            '<div class="modal-icon ' + (opts.tone || '') + '">' + icon(opts.icon || 'info') + '</div>' +
            '<div><h3>' + esc(opts.title) + '</h3>' + (opts.subtitle ? '<p>' + esc(opts.subtitle) + '</p>' : '') + '</div>' +
            '<button class="modal-close" data-action="close-modal" aria-label="Close dialog">' + icon('x') + '</button>' +
          '</div>' +
          '<div class="modal-body">' + body + '</div>' +
          footer +
        '</div>' +
      '</div>';

    var focusable = root.querySelector('input, select, textarea, button:not(.modal-close)');
    if (focusable) setTimeout(function () { focusable.focus(); }, 30);
  }

  function closeModal() {
    var root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
  }

  function openReceipt(result, kind) {
    if (!result || !result.event) return;
    var ev = result.event;
    var payload = JSON.stringify(ev.payload, null, 2);
    var isVerified = kind === 'verified';
    var isRejected = kind === 'rejected';
    var isDonation = kind === 'donation';
    var title = isVerified ? 'Verification anchored' : isRejected ? 'Rejection anchored' : isDonation ? 'Donation recorded' : 'Event anchored';
    var subtitle = 'Simulated transaction receipt · block #' + ev.index;
    var tone = isRejected ? '' : 'green';
    var iconName = isRejected ? 'x' : 'check';
    var receiptNote = isRejected
      ? 'The rejection is append-only. The private reason remains off-chain.'
      : 'The event is append-only; committed history cannot be silently rewritten.';
    openModal({
      title: title,
      subtitle: subtitle,
      icon: iconName,
      tone: tone,
      body:
        '<div class="success-banner" style="' + (isRejected ? 'border-color:var(--red-line);background:var(--red-soft)' : '') + '">' +
          '<div class="sb-head" style="' + (isRejected ? 'color:var(--red)' : '') + '">' + icon(iconName) + esc(result.message) + '</div>' +
          '<p style="' + (isRejected ? 'color:#991b1b' : '') + '">' + esc(receiptNote) + '</p>' +
        '</div>' +
        '<div class="receipt-grid">' +
          '<div class="kv"><span>Donor reference</span><strong>' + esc(ev.donorRef || '—') + '</strong></div>' +
          '<div class="kv"><span>Transaction</span><strong class="mono">' + esc(ev.txId) + '</strong></div>' +
          '<div class="kv"><span>Organisation</span><strong>' + esc(ev.payload.organizationID || ev.actor) + '</strong></div>' +
          '<div class="kv"><span>Block hash</span><strong class="mono">' + esc(shortHash(ev.blockHash, 14)) + '</strong></div>' +
        '</div>' +
        '<div class="proof-box"><div class="proof-label"><span>Anchored payload</span><span>on-chain</span></div><code>' + esc(payload) + '</code></div>',
      footer: '<button class="btn btn-ghost" data-action="close-modal">Close receipt</button>'
    });
  }

  BT.esc = esc;
  BT.icon = icon;
  BT.statusBadge = statusBadge;
  BT.eventChip = eventChip;
  BT.maskName = maskName;
  BT.initials = initials;
  BT.formatDateTime = formatDateTime;
  BT.formatDate = formatDate;
  BT.shortHash = shortHash;
  BT.maskPhone = maskPhone;
  BT.todayIso = todayIso;
  BT.currentOrg = currentOrg;
  BT.currentActor = currentActor;
  BT.allowedTabs = allowedTabs;
  BT.setRole = setRole;
  BT.setTab = setTab;
  BT.renderNav = renderNav;
  BT.renderTopbar = renderTopbar;
  BT.render = render;
  BT.save = save;
  BT.toast = toast;
  BT.openModal = openModal;
  BT.closeModal = closeModal;
  BT.openReceipt = openReceipt;
  BT.NAV = NAV;
  BT.FEATURES = FEATURES;
  BT.EVENT_META = EVENT_META;

  /* ------------------------------------------------------------------ */
  /* Overview                                                           */
  /* ------------------------------------------------------------------ */

  BT.views.overview = function () {
    var engine = BT.engine;
    var s = engine.stats();
    var flags = engine.integrityCheck().filter(function (r) { return !r.ok; }).length;
    var recent = engine.state.ledger.slice().reverse().slice(0, 6);
    var chain = s.chain;

    var recentRows = recent.map(function (ev) {
      return '<div class="activity">' +
        eventChip(ev.type) +
        '<span class="act-ref">' + esc(ev.donorRef || '—') + '</span>' +
        '<span class="act-actor">' + esc(ev.actorLabel) + '</span>' +
        '<span class="act-time">' + esc(formatDateTime(ev.timestamp)) + '</span>' +
      '</div>';
    }).join('');

    var registryRows = engine.state.donors.map(function (d) {
      return '<tr>' +
        '<td><span class="mono small">' + esc(d.ref) + '</span></td>' +
        '<td>' + esc(maskName(d.name)) + '</td>' +
        '<td><span class="badge info">' + esc(d.bloodGroup) + '</span></td>' +
        '<td class="muted">' + esc(d.area) + ', ' + esc(d.city) + '</td>' +
        '<td>' + statusBadge(d.status) + '</td>' +
        '<td class="muted">' + (d.discoverable ? 'Yes' : 'No') + '</td>' +
      '</tr>';
    }).join('');

    var nodeRows = BT.NETWORK_NODES.map(function (node, i) {
      return '<div class="node-row">' +
        '<span class="node-id">' + esc(node.id.replace('NODE-', '')) + '</span>' +
        '<span class="node-name">' + esc(node.name) + '</span>' +
        '<span class="online" title="Simulated node online"></span>' +
        '<span class="node-role">' + esc(node.role) + '</span>' +
      '</div>';
    }).join('');

    var featureCells = FEATURES.map(function (f, i) {
      return '<div class="feature">' +
        '<span class="f-num">' + (i + 1) + '</span>' +
        '<div><h4>' + esc(f[0]) + '</h4><p>' + esc(f[1]) + '</p></div>' +
      '</div>';
    }).join('');

    return '<div class="page">' +
      '<div class="page-head">' +
        '<div>' +
          '<div class="eyebrow">Phase 02 · working simulation</div>' +
          '<h1>Emergency blood donation, verified.</h1>' +
          '<p class="lede">Donors register, an authorised hospital or blood bank verifies them, and only verified &amp; discoverable profiles appear in emergency search. Every verification, rejection and donation is appended to a tamper-evident shared ledger.</p>' +
        '</div>' +
        '<div class="head-actions">' +
          '<button class="btn btn-primary btn-sm" data-action="goto" data-tab="donor" data-role="donor">' + icon('plus') + 'Register a donor</button>' +
          '<button class="btn btn-ghost btn-sm" data-action="goto" data-tab="hospital" data-role="hospital">' + icon('hospital') + 'Hospital console</button>' +
        '</div>' +
      '</div>' +

      '<div class="stats">' +
        '<div class="stat">' +
          '<div class="stat-icon">' + icon('user') + '</div>' +
          '<div class="stat-body"><div class="stat-value">' + s.donors + '</div><div class="stat-label">Registered donors</div><div class="stat-note">Synthetic profiles · DNR-1001 onwards</div></div>' +
        '</div>' +
        '<div class="stat green">' +
          '<div class="stat-icon">' + icon('shield') + '</div>' +
          '<div class="stat-body"><div class="stat-value">' + s.discoverable + '</div><div class="stat-label">Verified &amp; discoverable</div><div class="stat-note">' + s.verified + ' verified in total</div></div>' +
        '</div>' +
        '<div class="stat amber">' +
          '<div class="stat-icon">' + icon('clock') + '</div>' +
          '<div class="stat-body"><div class="stat-value">' + s.pending + '</div><div class="stat-label">Awaiting verification</div><div class="stat-note">Hidden from search until approved</div></div>' +
        '</div>' +
        '<div class="stat blue">' +
          '<div class="stat-icon">' + icon('cube') + '</div>' +
          '<div class="stat-body"><div class="stat-value">' + s.events + '</div><div class="stat-label">Anchored ledger events</div><div class="stat-note">' + s.donations + ' donation event' + (s.donations === 1 ? '' : 's') + '</div></div>' +
        '</div>' +
      '</div>' +

      '<div class="grid grid-2">' +
        '<section class="card">' +
          '<div class="section-title"><div><h2>Live verification pipeline</h2><p>Registration → hospital review → search → donation history.</p></div><span class="chip ' + (chain.valid ? 'chip-ok' : 'chip-bad') + '">' + icon(chain.valid ? 'check' : 'alert') + 'Chain ' + (chain.valid ? 'valid' : 'broken') + '</span></div>' +
          '<div class="pipeline-flow">' +
            '<div class="pipe-step"><div class="pipe-num">1</div><strong>Register</strong><span>Off-chain profile</span><div class="pipe-count"><b>' + s.donors + '</b> donors</div></div>' +
            '<div class="pipe-step"><div class="pipe-num">2</div><strong>Verify</strong><span>Authorised review</span><div class="pipe-count"><b>' + s.verified + '</b> verified</div></div>' +
            '<div class="pipe-step"><div class="pipe-num">3</div><strong>Search</strong><span>Verified + discoverable</span><div class="pipe-count"><b>' + s.discoverable + '</b> visible</div></div>' +
            '<div class="pipe-step"><div class="pipe-num">4</div><strong>Donate</strong><span>Append-only event</span><div class="pipe-count"><b>' + s.donations + '</b> recorded</div></div>' +
          '</div>' +
          '<div class="info-line">' + icon('info') + '<span>Status changes are written to the ledger first; the off-chain search index is refreshed only after the simulated consensus step succeeds.</span></div>' +
          '<div class="info-line">' + icon('lock') + '<span>Names, phone numbers and evidence documents never leave the off-chain store. The ledger only receives references, hashes, timestamps and organisation IDs.</span></div>' +
        '</section>' +
        '<section class="card">' +
          '<div class="section-title"><div><h2>Permissioned network</h2><p>Conceptual consortium · 4 approved nodes.</p></div><span class="chip">' + icon('network') + 'BFT-style</span></div>' +
          '<div class="node-list">' + nodeRows + '</div>' +
          '<div class="info-line">' + icon('shield') + '<span>Network membership is controlled. Only HOSP-A, BLOODBANK-B and HOSP-C hold the hospital / blood-bank verification role; the admin node cannot make clinical decisions.</span></div>' +
        '</section>' +
      '</div>' +

      '<section class="card">' +
        '<div class="section-title"><div><h2>The 12 prototype capabilities</h2><p>Everything the Phase 02 brief asks the prototype to demonstrate.</p></div><span class="chip chip-ok">' + icon('check') + 'Implemented</span></div>' +
        '<div class="feature-grid">' + featureCells + '</div>' +
      '</section>' +

      '<section class="card registry-card">' +
        '<div class="section-title"><div><h2>Synthetic donor register</h2><p>Seeded demo records · every value is fictional.</p></div><span class="chip">' + icon('file') + 'Appendix A</span></div>' +
        '<div class="table-wrap"><table class="data"><thead><tr><th>Reference</th><th>Display name</th><th>Blood group</th><th>General area</th><th>Verification status</th><th>Discoverable</th></tr></thead><tbody>' + registryRows + '</tbody></table></div>' +
        '<div class="info-line">' + icon('info') + '<span>DNR-1001 and DNR-1003 are verified; DNR-1002 is awaiting review; DNR-1004 was rejected. Only verified + discoverable records are searchable.</span></div>' +
      '</section>' +

      '<div class="grid grid-2">' +
        '<section class="card">' +
          '<div class="section-title"><div><h2>Latest ledger activity</h2><p>Newest events first.</p></div><button class="link-btn" data-action="set-tab" data-tab="ledger">Open explorer →</button></div>' +
          (recentRows || '<div class="empty-mini">No events yet.</div>') +
        '</section>' +
        '<section class="card tinted">' +
          '<div class="section-title"><div><h2>System health</h2><p>Live checks against the simulated ledger.</p></div></div>' +
          '<div class="stack">' +
            '<div class="switch-row"><div class="switch-copy"><strong>Ledger chain integrity</strong><span>' + s.events + ' blocks · previous-hash links</span></div><span class="badge ' + (chain.valid ? 'verified' : 'rejected') + '">' + (chain.valid ? 'Valid' : 'Broken') + '</span></div>' +
            '<div class="switch-row"><div class="switch-copy"><strong>Off-chain hash match</strong><span>' + (flags ? flags + ' record(s) differ from the anchor' : 'All records match their latest ledger hash') + '</span></div><span class="badge ' + (flags ? 'rejected' : 'verified') + '">' + (flags ? 'Review' : 'OK') + '</span></div>' +
            '<div class="switch-row"><div class="switch-copy"><strong>Privacy scan</strong><span>' + (s.privacy.ok ? 'No names, phones or emails found in ledger payloads' : s.privacy.violations.length + ' potential leak(s)') + '</span></div><span class="badge ' + (s.privacy.ok ? 'verified' : 'rejected') + '">' + (s.privacy.ok ? 'Clean' : 'Flagged') + '</span></div>' +
            '<div class="switch-row"><div class="switch-copy"><strong>Role-based access</strong><span>Donor self-verification is blocked in the contract layer</span></div><span class="badge verified">Enforced</span></div>' +
          '</div>' +
        '</section>' +
      '</div>' +

      '<div class="disclaimer">' + icon('alert') +
        '<span><strong>Academic simulation.</strong> This prototype uses fictional records and a browser-based ledger model. It is not connected to a real blockchain, hospital, laboratory, identity database or blood-bank system, and it must not be used for real clinical decisions. Blockchain verification records do not prove current medical fitness or donor availability.</span>' +
      '</div>' +
    '</div>';
  };
})();
