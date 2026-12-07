-- Review and compile in Oracle before deployment.
-- The caller owns COMMIT. This procedure does not invoke autonomous routines.
create or replace procedure PROJ1_2_DEL_COMP_BOM_SEMI_L1(
    P_MATERIAL_ID_M4         varchar2,
    P_FG_BOM_ID              varchar2,
    P_SEMI_FG_LV2_BOM_ID     varchar2,
    P_SEMI_FG_LV1_BOM_ID     varchar2,
    P_USER_ROLE              varchar2,
    P_USER                   varchar2,
    P_CNT_ROW       out      number,
    P_ERROR         out      varchar2
) is
    v_is_admin number := case when upper(trim(P_USER_ROLE)) = 'ADMIN' then 1 else 0 end;
    v_component_count number := 0;
    v_temp_count number := 0;
    v_failure varchar2(4000);

    cursor c_components is
        select t3.rowid as component_rowid, t3.MATERIAL_ID_M4, t3.USER_CREATE
          from PROJ1_2_DML_SEMI_L1_COMP_M4 t3
         where trim(t3.MATERIAL_ID_M4) = nvl(trim(P_MATERIAL_ID_M4), trim(t3.MATERIAL_ID_M4))
           and upper(trim(t3.STATUS_ROW)) = 'INS'
           and (v_is_admin = 1 or trim(t3.USER_CREATE) = trim(P_USER))
           and exists (
               select 1
                 from PROJ1_2_DML_SEMI_L1_ID t1
                where trim(t1.SEMI_FG_LV1_BOM_ID) = trim(t3.SEMI_FG_LV1_BOM_ID)
                  and trim(t1.FG_BOM_ID) = nvl(trim(P_FG_BOM_ID), trim(t1.FG_BOM_ID))
                  and trim(t1.SEMI_FG_LV2_BOM_ID) = nvl(trim(P_SEMI_FG_LV2_BOM_ID), trim(t1.SEMI_FG_LV2_BOM_ID))
                  and trim(t1.SEMI_FG_LV1_BOM_ID) = nvl(trim(P_SEMI_FG_LV1_BOM_ID), trim(t1.SEMI_FG_LV1_BOM_ID))
                  and nvl(upper(trim(t1.STATUS_ROW)), 'INS') not in ('COM', 'ETS')
                  and (v_is_admin = 1 or trim(t1.USER_CREATE) = trim(P_USER))
           )
         for update of t3.STATUS_ROW;
begin
    P_CNT_ROW := 0;
    P_ERROR := null;
    savepoint proj1_del_comp_sl1;

    if trim(P_USER) is null then
        raise_application_error(-20001, 'Deleting user is required.');
    end if;
    if trim(P_FG_BOM_ID) is null or trim(P_SEMI_FG_LV2_BOM_ID) is null
       or trim(P_SEMI_FG_LV1_BOM_ID) is null or trim(P_MATERIAL_ID_M4) is null then
        raise_application_error(-20004, 'Exact FG, LV2, LV1 BOM and component IDs are required.');
    end if;

    -- Parent FG/LV2/BOM status and button permissions are checked and locked by
    -- the application before this call. ADMIN bypasses creator checks only.
    for component in c_components loop
        delete from PROJ1_2_DML_SEMI_L1_COMP_M4
         where rowid = component.component_rowid;
        v_component_count := v_component_count + SQL%ROWCOUNT;

        -- Clean the original creator's reservation, while auditing the actor.
        -- Keep reservations still referenced by another component or raw child.
        delete from PROJ1_2_DML_SEMI_L1_COMP_M4_TP reservation
         where trim(reservation.MATERIAL_ID_M4_TMP) = trim(component.MATERIAL_ID_M4)
           and trim(reservation.USER_CREATE_TMP) = trim(component.USER_CREATE)
           and trim(reservation.STATUS_USED) = 'SAVED'
           and not exists (
               select 1 from PROJ1_2_DML_SEMI_L1_COMP_M4 remaining
                where trim(remaining.MATERIAL_ID_M4) = trim(component.MATERIAL_ID_M4)
           )
           and not exists (
               select 1 from PROJ1_2_DML_SEMI_L1_M4_COMP_M4 child
                where trim(child.COMP_M4_MATERIAL_ID_M4) = trim(component.MATERIAL_ID_M4)
           );
        v_temp_count := v_temp_count + SQL%ROWCOUNT;
    end loop;

    if v_component_count = 0 then
        raise_application_error(-20002, 'No editable component matched the BOM scope and creator policy.');
    end if;

    if v_temp_count > 0 then
        insert into PROJ1_2_TRN_LOG(TABLE_NAME_TRN, TYPE_DML_TRN, USER_DML_TRN, USER_ROLE_DML_TRN, TIME_DML_TRN)
        values ('PROJ1_2_DML_SEMI_L1_COMP_M4_TP', 'DELETE', P_USER, P_USER_ROLE, sysdate);
    end if;
    insert into PROJ1_2_TRN_LOG(TABLE_NAME_TRN, TYPE_DML_TRN, USER_DML_TRN, USER_ROLE_DML_TRN, TIME_DML_TRN)
    values ('PROJ1_2_DML_SEMI_L1_COMP_M4', 'DELETE', P_USER, P_USER_ROLE, sysdate);

    -- The original ETS call supplied an empty P_SECTION and empty identifiers.
    -- In the supplied helper this matches none of sections 1..11, so it performs
    -- no cleanup. Omit that no-op call rather than entering its autonomous
    -- transaction. A real ETS cleanup requires an explicit section and keys;
    -- no cleanup scope is inferred from a Component ID here.

    -- Count primary component rows, not temporary reservations or audit inserts.
    P_CNT_ROW := v_component_count;
exception
    when others then
        v_failure := SQLERRM;
        begin
            rollback to proj1_del_comp_sl1;
        exception
            when others then
                -- Preserve evidence of a nested routine ending the transaction.
                v_failure := substr(v_failure || '; rollback to savepoint failed: ' || SQLERRM, 1, 3500);
        end;
        P_CNT_ROW := 0;
        P_ERROR := substr('ERR-PROJ1_2_DEL_COMP_BOM_SEMI_L1: ' || v_failure, 1, 4000);
end;
/
