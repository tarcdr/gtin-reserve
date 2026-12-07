import { ButtonPermissionContext } from '@/Utils/ButtonPermissionContext';
import { useEffect, useState } from 'react';
import ApplicationLogo from '@/Components/ApplicationLogo';
import Dropdown from '@/Components/Dropdown';
import Modal from '@/Components/Modal';
import NavLink from '@/Components/NavLink';
import ResponsiveNavLink from '@/Components/ResponsiveNavLink';
import PageIdentity from '@/Components/PageIdentity';
import SecondaryButton from '@/Components/SecondaryButton';
import { EXPORT_TAB_CLOSED_NOTICE, watchExportTabAccess } from '@/Utils/watchExportTabAccess';
import { Link, router, usePage } from '@inertiajs/react';

function UserAvatar({ user }) {
    return (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm">
            {user?.avatar_url ? (
                <img
                    src={user.avatar_url}
                    alt={user?.employee_name || 'User avatar'}
                    className="h-full w-full object-cover"
                />
            ) : (
                <svg
                    className="h-7 w-7"
                    viewBox="0 0 48 48"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    aria-hidden="true"
                >
                    <circle cx="24" cy="24" r="24" fill="#F3F6FA" />
                    <circle cx="24" cy="18" r="8" fill="#9AA7B8" />
                    <path
                        d="M10 40c2.7-8.2 7.5-12.3 14-12.3S35.3 31.8 38 40"
                        fill="#9AA7B8"
                    />
                    <path
                        d="M10 40c2.7-8.2 7.5-12.3 14-12.3S35.3 31.8 38 40"
                        stroke="#9AA7B8"
                        strokeWidth="2"
                        strokeLinecap="round"
                    />
                </svg>
            )}
        </span>
    );
}

export default function Authenticated({ user, header, pageIdentity = null, onExportTabAccessChange, showDatabaseErrorModal = true, errorMessage = '', children }) {
    const [showingNavigationDropdown, setShowingNavigationDropdown] = useState(false);
    const [databaseError, setDatabaseError] = useState('');
    const { flash, overviewFlow, errors, features, auth } = usePage().props;
    const [buttonPermissions, setButtonPermissions] = useState(auth?.buttonPermissions);
    useEffect(() => setButtonPermissions(auth?.buttonPermissions), [auth?.buttonPermissions]);
    const isAdmin = auth?.canManageExportTab === true;
    const initialExportEnabled = features?.exportToSapTabEnabled !== false;
    const [exportEnabled, setExportEnabled] = useState(initialExportEnabled);
    const showExportClosedNotice = isAdmin && !exportEnabled && route().current('rm.report');
    useEffect(() => setExportEnabled(initialExportEnabled), [initialExportEnabled]);
    useEffect(() => {
        if (!auth?.user) return;
        let leaving = false;
        return watchExportTabAccess({
            url: route('export-to-sap.access'),
            onUnauthorized: () => { if (!leaving) { leaving = true; router.visit(route('login')); } },
            onAccess: ({ enabled, canAccess, buttonPermissions: latestPermissions }) => {
                if (latestPermissions && typeof latestPermissions === 'object' && !Array.isArray(latestPermissions)) {
                    setButtonPermissions(latestPermissions);
                }
                setExportEnabled(enabled);
                onExportTabAccessChange?.(enabled);
                if (!canAccess && route().current('rm.report') && !leaving) {
                    leaving = true;
                    // The guarded report route supplies the redirect and a server-side notice.
                    router.visit(route('rm.report'), { replace: true, onFinish: () => { leaving = false; } });
                }
            },
        });
    }, [auth?.user?.user_login, isAdmin, initialExportEnabled, onExportTabAccessChange]);
    const roleLabel = user?.role ? user.role.toUpperCase() : 'USER';

    useEffect(() => {
        const nextError = errorMessage || flash?.error || '';
        if (nextError) {
            setDatabaseError(nextError);
        }
    }, [flash, errorMessage, errors]);

    return (
        <ButtonPermissionContext.Provider value={buttonPermissions}>
        <div className="min-h-screen bg-gray-100 text-green-900 font-extrabold">
            <nav className="bg-white border-b border-gray-100">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex justify-between h-16">
                        <div className="flex">
                            <div className="shrink-0 flex items-center">
                                <Link href="/dashboard">
                                    <ApplicationLogo className="block h-9 w-auto fill-current text-gray-800" />
                                </Link>
                            </div>

                            <div className="hidden whitespace-nowrap space-x-8 sm:-my-px sm:ml-4 sm:flex">
                                <NavLink
                                    href={route('dashboard')}
                                    active={route().current('dashboard')}
                                    className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md px-2"
                                >
                                    Dashboard
                                </NavLink>

                                <div className="hidden sm:flex sm:items-center sm:ml-6">
                                    <div className="ml-3 relative">
                                        <Dropdown>
                                            <Dropdown.Trigger>
                                                <span className="rounded-md">
                                                    <button
                                                        type="button"
                                                        className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-extrabold rounded-md text-gray-500 bg-white hover:bg-green-50 hover:text-green-800 focus:outline-none transition ease-in-out duration-150 text-green-900 font-extrabold"
                                                    >
                                                        Product (FG)

                                                        <svg
                                                            className="ml-2 -mr-0.5 h-4 w-4"
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            viewBox="0 0 20 20"
                                                            fill="currentColor"
                                                        >
                                                            <path
                                                                fillRule="evenodd"
                                                                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                                                clipRule="evenodd"
                                                            />
                                                        </svg>
                                                    </button>
                                                </span>
                                            </Dropdown.Trigger>

                                            <Dropdown.Content align="left" width="64">
                                                <Dropdown.Link href={route('overview.products')}>Overview Products</Dropdown.Link>
                                                <Dropdown.Link href={route('product.new')} className="text-green-900 font-extrabold hover:bg-green-50">
                                                    New Product
                                                </Dropdown.Link>
                                                <Dropdown.Link href={route('product.search')} className="text-green-900 font-extrabold hover:bg-green-50">
                                                    Existing Product
                                                </Dropdown.Link>
                                                <Dropdown.Link href={route('material.report')} className="text-green-900 font-extrabold hover:bg-green-50">Report (FG)</Dropdown.Link>
                                            </Dropdown.Content>
                                        </Dropdown>
                                    </div>
                                </div>
                                <div className="hidden sm:flex sm:items-center sm:ml-6">
                                    <div className="ml-3 relative">
                                        <Dropdown>
                                            <Dropdown.Trigger>
                                                <span className="rounded-md">
                                                    <button
                                                        type="button"
                                                        className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-extrabold rounded-md text-gray-500 bg-white hover:bg-green-50 hover:text-green-800 focus:outline-none transition ease-in-out duration-150 text-green-900 font-extrabold"
                                                    >
                                                        Business Supply

                                                        <svg
                                                            className="ml-2 -mr-0.5 h-4 w-4"
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            viewBox="0 0 20 20"
                                                            fill="currentColor"
                                                        >
                                                            <path
                                                                fillRule="evenodd"
                                                                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                                                clipRule="evenodd"
                                                            />
                                                        </svg>
                                                    </button>
                                                </span>
                                            </Dropdown.Trigger>

                                            <Dropdown.Content align="left" width="64">
                                                <Dropdown.Link href={route('overview.bs')}>Overview Business Supply</Dropdown.Link>
                                                <Dropdown.Link href={route('business-supply.new')} className="text-green-900 font-extrabold hover:bg-green-50">
                                                    New Business Supply
                                                </Dropdown.Link>
                                                <Dropdown.Link href={route('business-supply.existing')} className="text-green-900 font-extrabold hover:bg-green-50">
                                                    Existing Business Supply
                                                </Dropdown.Link>
                                            </Dropdown.Content>
                                        </Dropdown>
                                    </div>
                                </div>
                                <div className="hidden sm:flex sm:items-center sm:ml-6">
                                    <div className="ml-3 relative">
                                        <Dropdown>
                                            <Dropdown.Trigger>
                                                <span className="rounded-md">
                                                    <button
                                                        type="button"
                                                        className="inline-flex items-center px-3 py-2 border border-transparent text-sm leading-4 font-extrabold rounded-md text-gray-500 bg-white hover:bg-green-50 hover:text-green-800 focus:outline-none transition ease-in-out duration-150 text-green-900 font-extrabold"
                                                    >
                                                        GTIN

                                                        <svg
                                                            className="ml-2 -mr-0.5 h-4 w-4"
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            viewBox="0 0 20 20"
                                                            fill="currentColor"
                                                        >
                                                            <path
                                                                fillRule="evenodd"
                                                                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                                                clipRule="evenodd"
                                                            />
                                                        </svg>
                                                    </button>
                                                </span>
                                            </Dropdown.Trigger>

                                            <Dropdown.Content>
                                                <Dropdown.Link href={route('request')} className="text-green-900 font-extrabold hover:bg-green-50">
                                                    Request
                                                </Dropdown.Link>
                                                <Dropdown.Link href={route('report')} className="text-green-900 font-extrabold hover:bg-green-50">
                                                    Confirm/Report
                                                </Dropdown.Link>
                                            </Dropdown.Content>
                                        </Dropdown>
                                    </div>
                                </div>
                                {(exportEnabled || isAdmin) && <NavLink
                                    href={route('rm.report')}
                                    active={route().current('rm.report')}
                                    className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md px-2"
                                >
                                    Export-to-SAP
                                </NavLink>}
                                {isAdmin && (
                                    <NavLink
                                        href={route('admin.users.index')}
                                        active={route().current('admin.users.index')}
                                        className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md px-2"
                                    >
                                        Account Management
                                    </NavLink>
                                )}
                            </div>
                        </div>

                        <div className="hidden sm:flex sm:items-center sm:ml-4">
                            <div className="relative">
                                <Dropdown>
                                    <Dropdown.Trigger>
                                        <span className="inline-flex rounded-md">
                                            <button
                                                type="button"
                                                className="inline-flex min-h-[52px] items-center gap-3 rounded-md border border-transparent px-3 py-2 text-sm font-extrabold leading-4 text-green-900 transition duration-150 ease-in-out hover:bg-green-100 hover:text-green-800 focus:outline-none focus:bg-green-100 focus:text-green-800"
                                            >
                                                <UserAvatar user={user} />
                                                <span className="text-center leading-5">
                                                    {`${user?.employee_name || '-'} (${roleLabel})`}
                                                </span>

                                                <svg
                                                    className="-mr-0.5 h-4 w-4"
                                                    xmlns="http://www.w3.org/2000/svg"
                                                    viewBox="0 0 20 20"
                                                    fill="currentColor"
                                                >
                                                    <path
                                                        fillRule="evenodd"
                                                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                                                        clipRule="evenodd"
                                                    />
                                                </svg>
                                            </button>
                                        </span>
                                    </Dropdown.Trigger>

                                    <Dropdown.Content>
                                        <Dropdown.Link href={route('profile.edit')} className="text-green-900 font-extrabold hover:bg-green-50">
                                            Profile
                                        </Dropdown.Link>
                                        <Dropdown.Link href={route('logout')} method="post" as="button" className="text-green-900 font-extrabold hover:bg-green-50">
                                            Log Out
                                        </Dropdown.Link>
                                    </Dropdown.Content>
                                </Dropdown>
                            </div>
                        </div>

                        <div className="-mr-2 flex items-center sm:hidden">
                            <button
                                onClick={() => setShowingNavigationDropdown((previousState) => !previousState)}
                                className="inline-flex items-center justify-center p-2 rounded-md text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:outline-none focus:bg-green-50 focus:text-green-800 transition duration-150 ease-in-out"
                            >
                                <svg className="h-6 w-6" stroke="currentColor" fill="none" viewBox="0 0 24 24">
                                    <path
                                        className={!showingNavigationDropdown ? 'inline-flex' : 'hidden'}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="2"
                                        d="M4 6h16M4 12h16M4 18h16"
                                    />
                                    <path
                                        className={showingNavigationDropdown ? 'inline-flex' : 'hidden'}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth="2"
                                        d="M6 18L18 6M6 6l12 12"
                                    />
                                </svg>
                            </button>
                        </div>
                    </div>
                </div>

                {showExportClosedNotice && (
                    <div className="hidden border-t border-amber-100 bg-amber-50 sm:block">
                        <p role="status" className="mx-auto max-w-7xl px-6 py-2 text-xs font-normal text-amber-900 lg:px-8">{EXPORT_TAB_CLOSED_NOTICE}</p>
                    </div>
                )}

                <div className={(showingNavigationDropdown ? 'block' : 'hidden') + ' sm:hidden'}>
                    <div className="pt-2 pb-3 space-y-1">
                        <ResponsiveNavLink
                            href={route('dashboard')}
                            active={route().current('dashboard')}
                            className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                        >
                            Dashboard
                        </ResponsiveNavLink>
                        <ResponsiveNavLink href={route('overview.products')} active={route().current('overview.products')}>
                            Overview Products
                        </ResponsiveNavLink>
                        <ResponsiveNavLink href={route('overview.bs')} active={route().current('overview.bs')}>
                            Overview Business Supply
                        </ResponsiveNavLink>
                        {/* <ResponsiveNavLink href={route('material.request')} active={route().current('material.request')}>
                            Material/Request
                        </ResponsiveNavLink> */}
                        <ResponsiveNavLink
                            href={route('material.report')}
                            active={route().current('material.report')}
                            className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                        >
                            Product(FG)-Report
                        </ResponsiveNavLink>
                        <ResponsiveNavLink
                            href={route('request')}
                            active={route().current('request')}
                            className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                        >
                            GTIN/Request
                        </ResponsiveNavLink>
                        <ResponsiveNavLink
                            href={route('business-supply.new')}
                            active={route().current('business-supply.new')}
                            className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                        >
                            New Business Supply
                        </ResponsiveNavLink>
                        <ResponsiveNavLink
                            href={route('business-supply.existing')}
                            active={route().current('business-supply.existing')}
                            className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                        >
                            Existing Business Supply
                        </ResponsiveNavLink>
                        <ResponsiveNavLink
                            href={route('report')}
                            active={route().current('report')}
                            className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                        >
                            GTIN_Confirm/Report
                        </ResponsiveNavLink>
                        {(exportEnabled || isAdmin) && <div><ResponsiveNavLink
                            href={route('rm.report')}
                            active={route().current('rm.report')}
                            className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                        >
                            Export-to-SAP
                        </ResponsiveNavLink>{showExportClosedNotice && <p className="px-3 pb-2 text-xs font-normal text-amber-800">{EXPORT_TAB_CLOSED_NOTICE}</p>}</div>}
                        {isAdmin && (
                            <ResponsiveNavLink
                                href={route('admin.users.index')}
                                active={route().current('admin.users.index')}
                                className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                            >
                                Account Management
                            </ResponsiveNavLink>
                        )}
                    </div>

                    <div className="pt-4 pb-1 border-t border-gray-200">
                        <div className="px-4">
                            <div className="text-base text-green-900 font-extrabold">{`${user?.employee_name || '-'} (${roleLabel})`}</div>
                        </div>

                        <div className="mt-3 space-y-1">
                            <ResponsiveNavLink
                                href={route('profile.edit')}
                                className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                            >
                                Profile
                            </ResponsiveNavLink>
                            <ResponsiveNavLink
                                method="post"
                                href={route('logout')}
                                as="button"
                                className="text-green-900 font-extrabold hover:text-green-800 hover:bg-green-50 focus:text-green-800 focus:bg-green-50 rounded-md"
                            >
                                Log Out
                            </ResponsiveNavLink>
                        </div>
                    </div>
                </div>
            </nav>

            {(header || pageIdentity) && (
                <header className="bg-white shadow">
                    <div className="relative max-w-7xl mx-auto overflow-hidden py-6 px-4 sm:px-6 lg:px-8 space-y-4">
                        {header}
                        {pageIdentity && (
                            <PageIdentity
                                pageId={pageIdentity.pageId}
                            />
                        )}
                    </div>
                </header>
            )}

            <main>{overviewFlow?.returnUrl ? <div className="max-w-7xl mx-auto px-4 pt-6 sm:px-6 lg:px-8">
                <Link href={overviewFlow.returnUrl} className="inline-flex rounded-md border border-gray-300 bg-white px-4 py-2 text-sm text-[#4C5E86] hover:bg-gray-50">กลับ Overview Products</Link>
                <p className="mt-2 text-xs font-normal text-gray-500">ข้อมูลใหม่จะปรากฏเมื่อกระบวนการเติม INDEX ทำงาน</p>
            </div> : null}
            {errors?.parent && <p role="alert" className="mx-auto mt-4 max-w-7xl rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">{errors.parent}</p>}
            {errors?.overview && <p role="alert" className="mx-auto mt-4 max-w-7xl rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">{errors.overview}</p>}
            {flash?.exportAccessNotice && <p role="status" className="mx-auto mt-4 max-w-7xl rounded-md border border-amber-200 bg-amber-50 p-4 text-sm font-normal text-amber-900">{flash.exportAccessNotice}</p>}
            {children}</main>

            <Modal
                show={showDatabaseErrorModal && Boolean(databaseError)}
                onClose={() => setDatabaseError('')}
                maxWidth="lg"
            >
                <div className="p-6">
                    <h3 className="text-lg font-bold text-red-700">Database Error</h3>
                    <p className="mt-3 text-sm font-medium text-gray-700 whitespace-pre-wrap">
                        {databaseError}
                    </p>

                    <div className="mt-6 flex justify-end">
                        <SecondaryButton type="button" onClick={() => setDatabaseError('')}>
                            Close
                        </SecondaryButton>
                    </div>
                </div>
            </Modal>
        </div>
        </ButtonPermissionContext.Provider>
    );
}
