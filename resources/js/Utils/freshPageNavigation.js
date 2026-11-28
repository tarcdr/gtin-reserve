const freshPaths = new Set(['/dashboard', '/overview/products', '/overview/bs']);

export function installFreshPageNavigation(browserWindow = window) {
    const needsFreshData = () => freshPaths.has(browserWindow.location.pathname.replace(/\/$/, ''));
    let reloading = false;
    const onHistory = () => {
        // Inertia restores history props without a server request. These reports need
        // a full entry request so the server can refresh their source data first.
        if (!reloading && needsFreshData()) {
            reloading = true;
            browserWindow.location.reload();
        }
    };
    const onPageShow = event => {
        if (event.persisted) onHistory();
    };
    browserWindow.addEventListener('popstate', onHistory);
    browserWindow.addEventListener('pageshow', onPageShow);
    return () => {
        browserWindow.removeEventListener('popstate', onHistory);
        browserWindow.removeEventListener('pageshow', onPageShow);
    };
}
