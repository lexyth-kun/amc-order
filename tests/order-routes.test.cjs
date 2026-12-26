const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const html = readFileSync('index.html', 'utf8');
const source = html.slice(html.indexOf('const AMC_TAB_HASH_ROUTES'), html.indexOf('// 4. CURSOR'));
const origin = 'https://order.almuthi.id';

function shop(path) {
    const location = new URL(path, origin);
    const history = [];
    function write(method) {
        return (_, title, next) => { history.push(method); location.href = next; };
    }
    const context = vm.createContext({
        URL, URLSearchParams, location, console,
        window: { location, history: { replaceState: write('replace'), pushState: write('push') } },
        SERVICES: [{ id: 'capcut', name: 'CapCut Pro' }, { id: 'adobe', name: 'Adobe Creative Cloud' }],
        GAME_SERVICES: [{ id: 'mobile-legend', name: 'Mobile Legends: Bang Bang' }],
        BUZZER_SERVICES: [{ id: 'ig-likes', name: 'Instagram Likes' }],
        currentOrderMode: 'aplikasi', currentService: null,
        setOrderTab(tab) {
            context.currentOrderMode = ({'topup-game':'game','pesanan-buzzer':'buzzer'})[tab] || 'aplikasi';
        },
        closeVariant() { context.currentService = null; },
        isServiceHidden(service) { return service.hidden; },
        openService(id) { context.currentService = id; }
    });
    vm.runInContext(source, context);
    return {ctx:context, history, finish() {
        vm.runInContext('amcRouteCatalogReady = true; amcOpenPendingService();', context);
    }};
}

test('incoming links resolve to the same service without appending history', () => {
    for (const path of ['/#aplikasi/capcut', '/#aplikasi/capcut-pro', '/aplikasi/capcut', '/aplikasi/capcut-pro/', '/aplikasi/capcut-pro']) {
        const {ctx,history,finish} = shop(path);
        ctx.amcApplyRouteFromLocation();
        assert.equal(ctx.currentService, null);
        finish();
        assert.equal(ctx.currentService, 'capcut');
        assert.equal(ctx.location.href, origin+'/aplikasi/capcut-pro');
        assert.ok(!history.includes('push'));
    }
});

test('preserve referral on incoming links, keep non-catalog routes at root', () => {
    const {ctx,finish} = shop('/?ref=abc#aplikasi/adobe-cc');
    ctx.amcApplyRouteFromLocation();
    finish();
    assert.equal(ctx.location.href, origin+'/aplikasi/adobe-creative-cloud?ref=abc');
    ctx.amcUpdateRouteForTab('history');
    assert.equal(ctx.location.href, origin+'/#riwayat');
    ctx.amcUpdateRouteForTab('order-aplikasi');
    ctx.amcUpdateRouteForService(ctx.SERVICES[0]);
    assert.equal(ctx.location.href, origin+'/aplikasi/capcut-pro');
});

test('dynamic catalog may finish later but cannot override subsequent navigation', () => {
    for (const leave of [false,true]) {
        const {ctx,finish} = shop('/#aplikasi/claude');
        ctx.amcApplyRouteFromLocation();
        if (leave) ctx.amcUpdateRouteForTab('order');
        ctx.SERVICES.push({ id:'claude', name:'Claude' });
        finish();
        assert.equal(ctx.currentService, leave ? null : 'claude');
        assert.equal(ctx.location.href, origin+(leave ? '/#dashboard' : '/aplikasi/claude-pro'));
    }
});

test('catalog namespaces do not overlap and hidden services stay closed', () => {
    for (const [old, target] of [['/#game/mobile-legend','/topup/mobile-legends'],['/#buzzer/ig-likes','/buzzer/instagram-likes']]) {
        const {ctx,finish} = shop(old);
        ctx.amcApplyRouteFromLocation();
        finish();
        assert.equal(ctx.location.href, origin+target);
    }
    const {ctx,finish} = shop('/aplikasi/capcut-pro');
    ctx.SERVICES[0].hidden = true;
    ctx.amcApplyRouteFromLocation();
    finish();
    assert.equal(ctx.currentService, null);
});
