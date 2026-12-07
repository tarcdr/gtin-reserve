import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const result = await build({
    stdin: {
        contents: "export { ButtonPermissionContext } from './resources/js/Utils/ButtonPermissionContext.js'; export { default as PermissionButton } from './resources/js/Components/PrimaryButton.jsx'; export { default as GtinReport } from './resources/js/Pages/Report.jsx'; export { default as FgPage } from './resources/js/Pages/PackMaterial/FgBom.jsx'; export { default as ProductPage } from './resources/js/Pages/Product/Detail.jsx'; export { default as Page } from './resources/js/Pages/PackMaterial/SemiFgLv1Bom.jsx'; export { default as Form } from './resources/js/Components/BomMaterialForm.jsx'; export { default as RawPage } from './resources/js/Pages/ExistingComponents/RawNew.jsx'; export { default as ExistingPage } from './resources/js/Pages/ExistingComponents/Select.jsx'; export { default as LevelForm } from './resources/js/Components/MaterialLevelForm.jsx'; export { ExportTabHistoryContent, formatAuditTime } from './resources/js/Components/ExportTabHistory.jsx'; export { default as UserManagement } from './resources/js/Pages/Admin/UserManagement.jsx'; export { default as NavLayout } from './resources/js/Layouts/AuthenticatedLayout.jsx'; export { default as DashboardPage } from './resources/js/Pages/Dashboard.jsx';",
        resolveDir: root,
    },
    bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic',
    loader: { '.png': 'dataurl' },
    define: { 'import.meta.env.DEV': 'false' },
    plugins: [{
        name: 'render-without-browser-or-network',
        setup(builder) {
            builder.onResolve({ filter: /^react(\/.*)?$/ }, args => ({ path: args.path, external: true }));
            builder.onResolve({ filter: /^react-select$/ }, () => ({ path: 'select', namespace: 'fixture' }));
            builder.onResolve({ filter: /^@inertiajs\/react$/ }, () => ({ path: 'inertia', namespace: 'fixture' }));
            builder.onResolve({ filter: /^@\/Layouts\/AuthenticatedLayout$/ }, () => ({ path: 'layout', namespace: 'fixture' }));
            builder.onResolve({ filter: /^@\/Components\/Modal$/ }, () => ({ path: 'modal', namespace: 'fixture' }));
            builder.onResolve({ filter: /^@\// }, args => builder.resolve(path.join(root, 'resources/js', args.path.slice(2)), { kind: args.kind, resolveDir: root }));
            builder.onLoad({ filter: /.*/, namespace: 'fixture' }, args => ({
                loader: 'jsx',
                contents: args.path === 'select' ? `import React from 'react'; export default function Select() { return <select />; }` : args.path === 'inertia' ? `
                    import React from 'react';
                    export const Head = () => null;
                    export const Link = ({ href, children, ...props }) => React.createElement('a', { href, ...props }, children);
                    export const router = { get() {}, delete() {} };
                    export const usePage = () => ({ props: { auth: { user: { user_login: 'tester' }, buttonPermissions: globalThis.testButtonPermissions ?? Object.fromEntries([...Array.from({length: 39}, (_, i) => 'B' + String(i + 1).padStart(3, '0')), ...Array.from({length: 22}, (_, i) => 'BS' + String(i + 1).padStart(3, '0'))].map(code => [code, true])), canManageExportTab: globalThis.testCanManageExportTab === true }, errors: globalThis.testPageErrors ?? {}, features: { exportToSapTabEnabled: globalThis.testExportTabEnabled !== false } } });
                    export const useForm = initial => {
                        const [data] = React.useState(initial);
                        const transform = React.useRef(data => data);
                        return { data, errors: initial.childId ? globalThis.testRawDeleteErrors ?? {} : {}, processing: false, setData() {}, setError() {}, clearErrors() {}, transform(callback) { transform.current = callback; }, patch(url, options) { globalThis.testFormRequests?.push({ url, data: transform.current(data), options }); } };
                    };
                ` : args.path === 'layout' ? `import React from 'react'; export default function Layout({ header, children, ...props }) { globalThis.testRenderedLayoutProps = props; globalThis.testRenderedHeader = header; return <main>{header}{children}</main>; }` : 'export default function Modal() { return null; }',
            }));
        },
    }],
});
const module = { exports: {} };
new Function('require', 'module', 'exports', result.outputFiles[0].text)((id) => {
    const dependency = require(id);
    return id === 'html-react-parser' ? dependency.default : dependency;
}, module, module.exports);
const { DashboardPage, ButtonPermissionContext, PermissionButton, GtinReport, FgPage, ProductPage, Page, Form, RawPage, ExistingPage, LevelForm, NavLayout, UserManagement, ExportTabHistoryContent, formatAuditTime } = module.exports;
const input = {
    fgMaterialId: 'FG1', fgBomId: 'BFG1', semiFgLv2BomId: 'BL2', semiFgLvBomId: 'BL1', levelMaterialId: 'L1',
    componentId: '400200004', mattype: '4', subMattype: '0', productCat: '40', productSubCat: '4002',
    searchDesc: 'Component', fullDescEn: 'English', fullDescTh: 'Thai', uom: 'DAY', statusRow: 'INS', canEdit: true, canDelete: true,
};
const render = (mode, overrides = {}) => renderToStaticMarkup(React.createElement(Page, {
    auth: { user: { user_login: 'tester' } }, InputData: { ...input, actionMode: mode, ...overrides },
    subMattypes: [{ code: '0' }], uoms: [{ code: 'DAY' }],
}));
const field = (html, id) => {
    const tag = html.match(new RegExp(`<(?:input|select)[^>]*id="${id}"[^>]*>`));
    assert.ok(tag, `missing ${id}`);
    return tag[0];
};

test('Detail renders read-only fields, Raw Material in the form, then footer actions', () => {
    const html = render('view');
    assert.match(html, /SEMI FG LV1 BOM - Detail/);
    const raw = html.indexOf('aria-label="Raw Material Components"');
    const footer = html.indexOf('Back to Semi FG Lv.1 Detail');
    assert.ok(html.indexOf('id="componentStatus"') < raw);
    assert.ok(raw < footer && footer < html.indexOf('</form>'));
    assert.ok(html.indexOf('From existing', raw) < html.indexOf('>New</h4>', raw));
    assert.match(field(html, 'componentStatus'), /value="INS"/);
    for (const id of ['searchDesc', 'fullDescEn', 'fullDescTh', 'uom', 'mattype', 'productSubCat', 'componentId']) {
        assert.match(field(html, id), /disabled/);
    }
    assert.match(html.slice(footer), />EDIT<\/button>/);
    assert.match(html.slice(footer), />DELETE<\/button>/);
});

test('Edit contains only main fields, leaves category locked and shows Update', () => {
    const html = render('edit');
    assert.doesNotMatch(html, /Raw Material Components|id="componentStatus"/);
    for (const id of ['searchDesc', 'fullDescEn', 'fullDescTh', 'uom']) assert.doesNotMatch(field(html, id), /disabled/);
    for (const id of ['mattype', 'subMattype', 'productSubCat', 'componentId']) assert.match(field(html, id), /disabled/);
    assert.match(html, /Back to BOM Detail/);
    assert.match(html, />Update<\/button>/);
});

test('Create and Delete do not mount Raw Material management', () => {
    assert.doesNotMatch(render('create'), /Raw Material Components/);
    const html = render('delete');
    assert.doesNotMatch(html, /Raw Material Components/);
    assert.match(field(html, 'searchDesc'), /disabled/);
});

test('completed or foreign-owned Detail keeps Edit and Delete disabled', () => {
    const html = render('view', { canEdit: false, canDelete: false });
    assert.match(html, /<button[^>]*disabled[^>]*>EDIT<\/button>/);
    assert.match(html, /<button[^>]*disabled[^>]*>DELETE<\/button>/);
});

test('shared form does not add LV1 sections or status to other BOM pages', () => {
    const html = renderToStaticMarkup(React.createElement(Form, { auth: { user: {} }, data: { actionMode: 'view' }, isViewMode: true }));
    assert.doesNotMatch(html, /Raw Material Components|id="componentStatus"|>EDIT<\/button>/);
});

test('Raw Material child Detail exposes Edit inside, with read-only fields', () => {
    const html = renderToStaticMarkup(React.createElement(RawPage, {
        auth: { user: { user_login: 'tester' } }, InputData: { ...input, actionMode: 'view', masterMaterialId: 'MASTER4', semiFgLv1BomId: 'BL1' },
        subMattypes: [{ code: '0' }], uoms: [{ code: 'DAY' }], backUrl: '/parent-detail',
    }));
    assert.match(html, /Raw Material Component - Detail/);
    assert.match(html, />EDIT<\/button>/);
    assert.doesNotMatch(html, />DELETE<\/button>/);
    assert.match(field(html, 'searchDesc'), /disabled/);
    assert.match(field(html, 'uom'), /disabled/);
});

test('Raw Material deletion remains a separate read-only process', () => {
    const html = renderToStaticMarkup(React.createElement(RawPage, {
        auth: { user: { user_login: 'tester' } }, InputData: { ...input, actionMode: 'delete', masterMaterialId: 'MASTER4', semiFgLv1BomId: 'BL1' },
        subMattypes: [{ code: '0' }], uoms: [{ code: 'DAY' }], backUrl: '/parent-detail',
    }));
    assert.match(html, /Raw Material Component - delete/);
    assert.match(html, />Delete<\/button>/);
    assert.doesNotMatch(html, />EDIT<\/button>/);
    assert.match(field(html, 'searchDesc'), /disabled/);
});

test('Raw Material Existing View has no Delete; its separate delete process does', () => {
    const renderExisting = (mode, scope = 'raw4') => renderToStaticMarkup(React.createElement(ExistingPage, {
        auth: { user: { user_login: 'tester' } }, scope, mode,
        context: { ...input, canWrite: true, masterMaterialId: 'MASTER4', semiFgLv1BomId: 'BL1' },
        selected: { code: 'RAW4', no: '1', label: 'Existing raw', status: 'INS', userCreate: 'tester' }, backUrl: '/parent-detail',
    }));
    const view = renderExisting('view');
    assert.doesNotMatch(view, />DELETE<\/button>/);
    assert.match(field(view, 'existingComponentId'), /disabled/);
    const remove = renderExisting('delete');
    assert.match(remove, /Raw Material - Delete Existing Component/);
    assert.match(remove, />DELETE<\/button>/);
    assert.match(field(remove, 'existingComponentId'), /disabled/);
    assert.match(renderExisting('view', 'fg'), />DELETE<\/button>/);
});

test('Existing LV1 requires no Brand selector while LV2 retains it', () => {
    const props = { auth: { user: {} }, mode: 'create', context: { canWrite: true }, filters: { brands: [{value: 'BS', label: 'BS'}], mattypes: [{value: '3', label: '3'}], subMattypes: [{value: '0', label: '0'}] }, backUrl: '/' };
    const lv1 = renderToStaticMarkup(React.createElement(ExistingPage, { ...props, scope: 'level1' }));
    const lv2 = renderToStaticMarkup(React.createElement(ExistingPage, { ...props, scope: 'level2' }));
    assert.doesNotMatch(lv1, /id="brand"/);
    assert.match(lv2, /id="brand"/);
});

test('both Semi FG component tables place Existing before New with matching columns', () => {
    for (const levelKey of ['semiFgLv1', 'semiFgLv2']) {
        const html = renderToStaticMarkup(React.createElement(LevelForm, {
            auth: { user: {} }, title: 'Semi FG', levelKey, components: [],
            InputData: { mode: 'view', fgMaterialId: 'FG', fgBomId: 'BFG', materialId: 'L1', levelBomId: 'B30000008_RK_01', parentLevelBomId: 'BL2', statusRow: 'INS', existingComponentsAvailability: { ready: true } },
        }));
        assert.ok(html.indexOf('Components From Existing') < html.indexOf('New Components'));
        assert.equal((html.match(/<colgroup>/g) || []).length, 2);
    }
});

test('the global setting controls both desktop and mobile menus without changing routes', () => {
    globalThis.route = name => name ? name : { current: () => false };
    try {
        globalThis.testCanManageExportTab = false;
        globalThis.testExportTabEnabled = true;
        const enabled = renderToStaticMarkup(React.createElement(NavLayout, { user: { role: 'admin' } }));
        assert.equal((enabled.match(/href="rm.report"/g) || []).length, 2);
        globalThis.testExportTabEnabled = false;
        const disabled = renderToStaticMarkup(React.createElement(NavLayout, { user: { role: 'admin' } }));
        assert.doesNotMatch(disabled, /href="rm.report"/);
        assert.doesNotMatch(disabled, /Account Management/);
    } finally { delete globalThis.testCanManageExportTab; delete globalThis.testExportTabEnabled; delete globalThis.route; }
});


test('admin permission controls account links in both desktop and mobile navigation', () => {
    globalThis.route = name => name ? name : { current: () => false };
    try {
        for (const permission of [true, false, undefined]) {
            globalThis.testCanManageExportTab = permission;
            const html = renderToStaticMarkup(React.createElement(NavLayout, { user: { role: 'ADMIN' } }));
            assert.equal((html.match(/href="admin.users.index"/g) || []).length, permission === true ? 2 : 0);
        }
    } finally { delete globalThis.testCanManageExportTab; delete globalThis.route; }
});

test('export controls are absent without backend permission and retain enabled-state rules', () => {
    globalThis.route = name => name;
    try {
        for (const role of ['ADMIN', 'RD', 'PUR', 'GTIN', '', null]) {
            const html = renderToStaticMarkup(React.createElement(UserManagement, { auth: { user: { role }, canManageExportTab: false } }));
            assert.doesNotMatch(html, /Enable-TAB|Disable-TAB|Export-to-SAP ·|ดูประวัติ/);
        }
        for (const enabled of [true, false]) {
            const html = renderToStaticMarkup(React.createElement(UserManagement, { auth: { user: { role: 'ADMIN' }, canManageExportTab: true }, exportToSapTabEnabled: enabled }));
            assert.match(html, /ดูประวัติ/);
            assert.doesNotMatch(html, /กำลังโหลดประวัติ/);
            for (const [label, disabled] of [['Enable-TAB', enabled], ['Disable-TAB', !enabled]]) {
                const button = html.match(new RegExp(`<button[^>]*>${label}</button>`));
                assert.ok(button);
                assert.equal(button[0].includes('disabled'), disabled);
            }
        }
    } finally { delete globalThis.route; }
});


test('clicking Disable and Enable sends PATCH with the requested boolean using void-returning transform', () => {
    globalThis.route = name => name;
    globalThis.testFormRequests = [];
    const findAction = (node, label) => {
        if (!node || typeof node !== 'object') return null;
        if (node.props?.children === label && typeof node.props?.onClick === 'function') return node;
        for (const child of React.Children.toArray(node.props?.children)) {
            const found = findAction(child, label);
            if (found) return found;
        }
        return null;
    };
    try {
        for (const [enabled, label, requested] of [[true, 'Disable-TAB', false], [false, 'Enable-TAB', true]]) {
            renderToStaticMarkup(React.createElement(UserManagement, { auth: { user: { role: 'ADMIN' }, canManageExportTab: true }, exportToSapTabEnabled: enabled }));
            const action = findAction(globalThis.testRenderedHeader, label);
            assert.ok(action);
            action.props.onClick();
            const request = globalThis.testFormRequests.at(-1);
            assert.deepEqual({ url: request.url, data: request.data, preserveScroll: request.options.preserveScroll }, { url: 'admin.settings.export-to-sap-tab', data: { enabled: requested }, preserveScroll: true });
            assert.equal(typeof request.options.onSuccess, 'function');
        }
        assert.equal(globalThis.testFormRequests.length, 2);
    } finally { delete globalThis.route; delete globalThis.testFormRequests; delete globalThis.testRenderedHeader; }
});


test('admin retains both export links and receives closure notices, while ordinary users lose them', () => {
    globalThis.route = name => name ? name : { current: () => true };
    try {
        globalThis.testExportTabEnabled = false;
        globalThis.testCanManageExportTab = true;
        const admin = renderToStaticMarkup(React.createElement(NavLayout, { user: { role: 'ADMIN' } }));
        assert.equal((admin.match(/href="rm.report"/g) || []).length, 2);
        assert.equal((admin.match(/ผู้ใช้อื่นไม่เห็นเมนู Export-to-SAP และไม่สามารถเข้าใช้งานได้/g) || []).length, 2);
        const panel = renderToStaticMarkup(React.createElement(UserManagement, { auth: { user: { role: 'ADMIN' }, canManageExportTab: true }, exportToSapTabEnabled: false }));
        assert.doesNotMatch(panel, /ผู้ใช้อื่นไม่เห็นเมนู/);
        globalThis.route = name => name ? name : { current: () => false };
        const otherPage = renderToStaticMarkup(React.createElement(NavLayout, { user: { role: 'ADMIN' } }));
        assert.doesNotMatch(otherPage, /ผู้ใช้อื่นไม่เห็นเมนู/);
        assert.equal((otherPage.match(/href="rm.report"/g) || []).length, 2);
        globalThis.testCanManageExportTab = false;
        const user = renderToStaticMarkup(React.createElement(NavLayout, { user: { role: 'RD' } }));
        assert.doesNotMatch(user, /href="rm.report"|ผู้ใช้อื่นไม่เห็นเมนู/);
        const openedPanel = renderToStaticMarkup(React.createElement(UserManagement, { auth: { user: { role: 'ADMIN' }, canManageExportTab: true }, exportToSapTabEnabled: true }));
        assert.match(openedPanel, /Export-to-SAP · Enabled/);
        assert.doesNotMatch(openedPanel, /ผู้ใช้อื่นไม่เห็นเมนู/);
    } finally { delete globalThis.route; delete globalThis.testExportTabEnabled; delete globalThis.testCanManageExportTab; }
});


test('settings history distinguishes loading, errors, empty data, and renders UTC as Thailand time', () => {
    const renderHistory = props => renderToStaticMarkup(React.createElement(ExportTabHistoryContent, props));
    assert.match(renderHistory({ loading: true }), /กำลังโหลดประวัติ/);
    assert.match(renderHistory({ error: 'ติดตั้ง SQL ก่อน' }), /role="alert"/);
    assert.match(renderHistory({ error: 'ติดตั้ง SQL ก่อน' }), /ลองใหม่/);
    assert.match(renderHistory({ result: { data: [], current_page: 1, last_page: 1, total: 0 } }), /ยังไม่มีประวัติ/);
    const html = renderHistory({ result: { data: [{ id: '27', changed_at: '2026-11-07T08:00:00+00:00', changed_by: 'admin-a', previous_value: null, value: '0' }], current_page: 1, last_page: 2, total: 27 } });
    assert.match(html, /15:00:00/);
    assert.match(html, /admin-a/);
    assert.match(html, /ข้อมูลเดิมก่อนเริ่มเก็บประวัติ/);
    assert.match(html, /Disabled/);
    assert.match(html, /27 รายการ/);
    assert.equal(formatAuditTime(null), '—');
    assert.equal(formatAuditTime('invalid'), '—');
});


test('completed new Semi FG disables Existing add actions; INS remains available', () => {
    globalThis.route = name => name;
    try {
        const renderProduct = status => renderToStaticMarkup(React.createElement(ProductPage, {
            auth: { user: { user_login: 'tester' } }, InputData: {
                materialId: 'FG', bomId: 'BFG', fgStatus: 'INS', mattype: '1',
                semiFgLv2: { bomId: 'BL2', statusRow: status },
                existingLevelAvailability: { level1: { ready: true }, level2: { ready: true } },
            },
        }));
        for (const status of ['COM', 'ETS']) {
            const html = renderProduct(status);
            for (const level of [1, 2]) assert.match(html, new RegExp(`<button[^>]* disabled=""[^>]*>CREATE SEMI FG LEVEL ${level} BY EXISTING</button>`));
            assert.match(html, /View Semi FG Level 2/);
        }
        const html = renderProduct('INS');
        for (const level of [1, 2]) assert.doesNotMatch(html, new RegExp(`<button[^>]* disabled=""[^>]*>CREATE SEMI FG LEVEL ${level} BY EXISTING</button>`));
    } finally { delete globalThis.route; }
});

test('Existing BOM Delete is disabled by a closed context or closed material status', () => {
    for (const scope of ['level1', 'level2']) for (const gate of [{ canWrite: false, idStatus: 'INS' }, { canWrite: true, idStatus: 'COM' }]) {
        const html = renderToStaticMarkup(React.createElement(ExistingPage, {
            auth: { user: { user_login: 'tester' } }, scope, mode: 'view',
            context: { fgMaterialId: 'FG', fgBomId: 'BFG', canWrite: gate.canWrite },
            selected: { code: 'BOM', status: 'INS', userCreate: 'tester', idStatus: gate.idStatus }, backUrl: '/fg',
        }));
        assert.match(html, /<button[^>]* disabled=""[^>]*>DELETE<\/button>/);
        assert.match(html, />BACK<\/button>/);
    }
});


test('FG Complete disables New LV2 Delete even if the level response still says INS', () => {
    globalThis.route = name => name;
    try {
        for (const fgStatus of ['COM', 'ETS']) {
            const html = renderToStaticMarkup(React.createElement(ProductPage, {
                auth: { user: { user_login: 'tester' } }, InputData: {
                    materialId: 'FG', bomId: 'BFG', fgStatus, mattype: '1',
                    semiFgLv2: { bomId: 'BL2', statusRow: 'INS' },
                    existingLevelAvailability: { level1: { ready: true }, level2: { ready: true } },
                },
            }));
            assert.match(html, /<button[^>]* disabled=""[^>]*>\s*DELETE SEMI FG LV2\s*<\/button>/);
            const view = html.match(/<button[^>]*>View Semi FG Level 2<\/button>/)?.[0];
            assert.ok(view);
            assert.doesNotMatch(view, / disabled=""/);
        }
    } finally { delete globalThis.route; }
});


test('role permissions disable BOM actions while preserving other disabled conditions', () => {
    try {
        globalThis.testButtonPermissions = { B027: true, B038: false, B039: true };
        let html = renderToStaticMarkup(React.createElement(Page, { auth: { user: { user_login: 'tester' } }, InputData: { ...input, actionMode: 'view', canEdit: true, canDelete: true } }));
        assert.match(html, /data-permission="B038"[^>]*disabled/);
        assert.doesNotMatch(html, /data-permission="B039"[^>]*disabled/);
        globalThis.testButtonPermissions.B038 = true;
        globalThis.testButtonPermissions.B027 = false;
        html = renderToStaticMarkup(React.createElement(Page, { auth: { user: { user_login: 'tester' } }, InputData: { ...input, actionMode: 'view', canEdit: false, canDelete: true } }));
        assert.doesNotMatch(html, /data-permission="B038"[^>]*disabled/);
        assert.match(html, /data-permission="B039"[^>]*disabled/);
    } finally {
        delete globalThis.testButtonPermissions;
    }
});


test('FG component delete form disables Delete when B015 is denied', () => {
    try {
        globalThis.testButtonPermissions = { B015: false };
        let html = renderToStaticMarkup(React.createElement(FgPage, { auth: { user: { user_login: 'tester' } }, InputData: { ...input, actionMode: 'delete' } }));
        assert.match(html, /data-permission="B015"[^>]*disabled/);
        globalThis.testButtonPermissions.B015 = true;
        html = renderToStaticMarkup(React.createElement(FgPage, { auth: { user: { user_login: 'tester' } }, InputData: { ...input, actionMode: 'delete' } }));
        assert.doesNotMatch(html, /data-permission="B015"[^>]*disabled/);
    } finally {
        delete globalThis.testButtonPermissions;
    }
});


test('parent B027 and detail B038 delete buttons and confirmations are independent', () => {
    try {
        for (const parent of [false, true]) {
            for (const detail of [false, true]) {
                globalThis.testButtonPermissions = { B027: parent, B038: detail };
                const parentHtml = renderToStaticMarkup(React.createElement(LevelForm, {
                    auth: { user: { user_login: 'tester' } }, title: 'Semi FG', levelKey: 'semiFgLv1',
                    components: [{ sourceType: 'component', code: '400200004', status: 'INS' }],
                    InputData: { mode: 'view', fgMaterialId: 'FG', fgBomId: 'BFG', materialId: 'L1', levelBomId: 'BL1', parentLevelBomId: 'BL2', statusRow: 'INS' },
                }));
                const parentTag = parentHtml.match(/<button[^>]*data-permission="B027"[^>]*>/)?.[0];
                assert.ok(parentTag);
                assert.equal(parentTag.includes('disabled'), !parent);
                for (const fromDetail of [false, true]) {
                    const html = renderToStaticMarkup(React.createElement(Page, {
                        auth: { user: { user_login: 'tester' } },
                        InputData: { ...input, actionMode: 'delete', deleteFromDetail: fromDetail, canDelete: true },
                    }));
                    const code = fromDetail ? 'B038' : 'B027';
                    const tag = html.match(new RegExp('<button[^>]*data-permission="' + code + '"[^>]*>'))?.[0];
                    assert.ok(tag);
                    assert.equal(tag.includes('disabled'), !(fromDetail ? detail : parent));
                }
            }
        }
    } finally {
        delete globalThis.testButtonPermissions;
    }
});


test('GTIN procedure errors render above the report as escaped alert text', () => {
    const props = { auth: { user: { user_login: 'tester' } }, search: '10BS' };
    const html = renderToStaticMarkup(React.createElement(GtinReport, { ...props, flash: { error: 'TEST <script>bad()</script>' } }));
    assert.match(html, /role="alert"/);
    assert.match(html, /TEST &lt;script&gt;bad\(\)&lt;\/script&gt;/);
    assert.ok(html.indexOf('role="alert"') < html.indexOf('<table'));
    assert.match(field(html, 'search'), /value="10BS"/);
    const clean = renderToStaticMarkup(React.createElement(GtinReport, { ...props, flash: {} }));
    assert.doesNotMatch(clean, /role="alert"/);
});


test('GTIN report reads p_error directly in position 1 and opts out of global error popup', () => {
    const html = renderToStaticMarkup(React.createElement(GtinReport, {
        auth: { user: { user_login: 'tester' } }, p_error: 'TEST', flash: {},
    }));
    assert.equal(globalThis.testRenderedLayoutProps.showDatabaseErrorModal, false);
    assert.match(html, /role="alert"[^>]*>TEST<\/div>/);
    assert.ok(html.indexOf('role="alert"') < html.indexOf('Download'));
    assert.ok(html.indexOf('Download') < html.indexOf('<table'));
});


test('live permission context overrides initial page permissions', () => {
    for (const allowed of [false, true]) {
        const html = renderToStaticMarkup(React.createElement(ButtonPermissionContext.Provider, { value: { BS001: allowed } },
            React.createElement(PermissionButton, { permission: 'BS001' }, 'Generate')));
        assert.equal(/disabled/.test(html), !allowed);
    }
});

test('Account Management offers supplied database roles and chooses an available default', () => {
    const html = renderToStaticMarkup(React.createElement(UserManagement, { auth: { user: {} }, roles: ['gtin', 'qa'] }));
    assert.match(html, /<option value="qa">QA<\/option>/);
    assert.match(html, /<option value="gtin" selected="">GTIN<\/option>/);
    assert.doesNotMatch(html, /<option value="rd"/);
});


test('Account Management displays all seven database role rows including OTH', () => {
    const roles = ['admin', 'rd', 'pur', 'sc', 'npd', 'gtin', 'oth'];
    const html = renderToStaticMarkup(React.createElement(UserManagement, { auth: { user: {} }, roles }));
    let previous = -1;
    for (const role of roles) {
        const position = html.indexOf('value="' + role + '"');
        assert.ok(position > previous);
        previous = position;
    }
    assert.match(html, /<option value="oth">OTH<\/option>/);
});


test('Dashboard displays startup P_ERROR as escaped alert text', () => {
    const previousRoute = globalThis.route;
    globalThis.route = name => '/' + name;
    try {
    const html = renderToStaticMarkup(React.createElement(DashboardPage, {
        auth: { user: { user_login: 'admin3', role: 'admin' } }, startupError: '<script>ERROR</script>',
    }));
    assert.match(html, /role="alert"[^>]*>&lt;script&gt;ERROR&lt;\/script&gt;/);
    assert.doesNotMatch(html, /<script>ERROR/);
    } finally { globalThis.route = previousRoute; }
});

test('Raw Existing delete confirmation allows ADMIN across creators but locks completed rows', () => {
    const props = {
        auth: { user: { user_login: 'admin3', role: 'admin' } }, scope: 'raw4', mode: 'delete',
        context: { canWrite: true, fgMaterialId: 'FG1', fgBomId: 'BFG1', semiFgLv1BomId: 'BL1', masterMaterialId: 'MASTER4' },
        selected: { no: '1', code: 'RAW4', status: 'INS', userCreate: 'other' }, backUrl: '/',
    };
    const renderDelete = overrides => renderToStaticMarkup(React.createElement(ExistingPage, { ...props, ...overrides }));
    assert.doesNotMatch(renderDelete({}), /<button[^>]*disabled=""[^>]*>DELETE/);
    for (const status of ['COM', 'ETS']) {
        assert.match(renderDelete({ selected: { ...props.selected, status } }), /<button[^>]*disabled=""[^>]*>DELETE/);
    }
    assert.match(renderDelete({ context: { ...props.context, canWrite: false } }), /<button[^>]*disabled=""[^>]*>DELETE/);
});


test('FG component Delete remains enabled for ADMIN before FG Complete even with completed Semi FG', () => {
    const previousRoute = globalThis.route;
    globalThis.route = name => name;
    try {
        const renderProduct = fgStatus => renderToStaticMarkup(React.createElement(ProductPage, {
            auth: { user: { user_login: 'admin3', role: 'admin' } }, InputData: {
                materialId: 'FG', bomId: 'BFG', fgStatus, mattype: '1',
                fgComponents: [{ no: '1', code: 'PACK1', label: 'Existing packaging', sourceType: 'matid', status: 'INS', userCreate: 'other' }],
                semiFgLv2: { bomId: 'BL2', statusRow: 'COM' }, semiFgLv1: { bomId: 'BL1', statusRow: 'COM' },
            },
        })).split('aria-label="FG Components"')[1].split('</section>')[0];
        assert.doesNotMatch(renderProduct('INS'), /<button[^>]*disabled=""[^>]*>DELETE<\/button>/);
        assert.match(renderProduct('INS'), /<button[^>]*>DELETE<\/button>/);
        for (const status of ['COM', 'ETS']) assert.match(renderProduct(status), /<button[^>]*disabled=""[^>]*>DELETE<\/button>/);
        const html = renderToStaticMarkup(React.createElement(ExistingPage, {
            auth: { user: { user_login: 'admin3', role: 'admin' } }, scope: 'fg', mode: 'view',
            context: { canWrite: true, fgMaterialId: 'FG', fgBomId: 'BFG' },
            selected: { no: '1', code: 'PACK1', status: 'INS', userCreate: 'other' }, backUrl: '/',
        }));
        assert.doesNotMatch(html, /<button[^>]*disabled=""[^>]*>DELETE<\/button>/);
    } finally { globalThis.route = previousRoute; }
});


test('Raw New delete displays errors returned to its deletion form', () => {
    globalThis.testRawDeleteErrors = { componentId: 'DELETE-FAILED <details>' };
    try {
        const html = renderToStaticMarkup(React.createElement(RawPage, {
            auth: { user: { user_login: 'tester' } },
            InputData: { ...input, actionMode: 'delete', semiFgLv1BomId: 'BL1', masterMaterialId: 'MASTER4' },
            subMattypes: [{ code: '0' }], uoms: [{ code: 'DAY' }], backUrl: '/',
        }));
        assert.match(html, /DELETE-FAILED &lt;details&gt;/);
        assert.match(html, /400200004/);
    } finally { delete globalThis.testRawDeleteErrors; }
});


test('ADMIN can delete Semi FG Existing components from either level while context is writable', () => {
    for (const scope of ['semi1', 'semi2']) {
        const props = {
            auth: { user: { user_login: 'admin3', role: 'admin' } }, scope, mode: 'delete',
            context: { canWrite: true, fgMaterialId: 'FG1', fgBomId: 'BFG1' },
            selected: { no: '1', code: 'EXIST', status: 'INS', userCreate: 'other' }, backUrl: '/',
        };
        const html = renderToStaticMarkup(React.createElement(ExistingPage, props));
        assert.match(html, /<button[^>]*>DELETE<\/button>/);
        assert.doesNotMatch(html, /<button[^>]*disabled=""[^>]*>DELETE<\/button>/);
        const locked = renderToStaticMarkup(React.createElement(ExistingPage, { ...props, context: { ...props.context, canWrite: false } }));
        assert.match(locked, /<button[^>]*disabled=""[^>]*>DELETE<\/button>/);
    }
});


test('FG page sends delete errors to the shared modal without inline duplicates and explains the LV2 dependency lock', () => {
    const previousRoute = globalThis.route;
    globalThis.route = name => name;
    globalThis.testPageErrors = { delete: 'Procedure returned P_CNT_ROW = 0' };
    try {
        const props = { auth: { user: { user_login: 'admin3', role: 'admin' } }, InputData: {
            materialId: 'FG1', bomId: 'BFG1', mattype: '1', fgStatus: 'INS',
            semiFgLv2: { bomId: 'BL2', id: 'L2', statusRow: 'INS' },
            semiFgLv1: { bomId: 'BL1', id: 'L1', statusRow: 'INS' },
        } };
        const html = renderToStaticMarkup(React.createElement(ProductPage, props));
        assert.equal(globalThis.testRenderedLayoutProps.errorMessage, 'Procedure returned P_CNT_ROW = 0');
        assert.doesNotMatch(html, /Procedure returned P_CNT_ROW = 0/);
        assert.match(html, /id="lv2-delete-dependency"/);
        assert.match(html, /<button[^>]*disabled=""[^>]*>\s*DELETE SEMI FG LV2/);
        const unlocked = renderToStaticMarkup(React.createElement(ProductPage, { ...props, InputData: { ...props.InputData, semiFgLv1: null } }));
        assert.doesNotMatch(unlocked, /id="lv2-delete-dependency"/);
        assert.doesNotMatch(unlocked, /<button[^>]*disabled=""[^>]*>\s*DELETE SEMI FG LV2/);
    } finally { globalThis.route = previousRoute; delete globalThis.testPageErrors; }
});
