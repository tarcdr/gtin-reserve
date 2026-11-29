import { usePage } from '@inertiajs/react';

export default function useButtonPermission(code) {
    const page = usePage();
    const permissions = page?.props?.auth?.buttonPermissions;
    return !code || !permissions || (Array.isArray(code) ? code : [code]).every((key) => permissions[key] === true);
}
