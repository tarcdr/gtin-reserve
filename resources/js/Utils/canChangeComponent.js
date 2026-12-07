export function canChangeComponent(row, user) {
    return String(row?.status ?? '').trim() === 'INS'
        && (String(user?.role ?? '').trim().toLowerCase() === 'admin'
            || String(row?.userCreate ?? '').trim() === String(user?.user_login ?? '').trim());
}
