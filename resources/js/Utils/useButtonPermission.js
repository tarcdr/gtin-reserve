import { useContext } from 'react';
import { ButtonPermissionContext } from './ButtonPermissionContext';
import { usePage } from '@inertiajs/react';

export default function useButtonPermission(code) {
    const page = usePage();
    const currentPermissions = useContext(ButtonPermissionContext);
    const permissions = currentPermissions ?? page?.props?.auth?.buttonPermissions;
    return !code || (permissions !== undefined && permissions !== null && (Array.isArray(code) ? code : [code]).every((key) => permissions[key] === true));
}
