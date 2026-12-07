import DatabaseErrorContent from '@/Components/DatabaseErrorContent';
import { canChangeComponent } from '@/Utils/canChangeComponent';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import SecondaryButton from '@/Components/SecondaryButton';
import SuccessButton from '@/Components/SuccessButton';
import DangerButton from '@/Components/DangerButton';
import Modal from '@/Components/Modal';
import DeleteDebugPanel from '@/Components/DeleteDebugPanel';
import { useState } from 'react';
import { useEffect } from 'react';
import { capitalizeFirstLetter } from '@/Utils/capitalizeFirstLetter';

const normalizeSemiFgForBomDisplay = (item) => {
  if (!item || String(item?.bomId || '').trim() === '') {
    return null;
  }

  return item;
};

function BomZone({ title, subtitle, number, children }) {
  return <section aria-label={title} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-5 flex items-start gap-3">
      {number && <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#3e8054] text-sm font-semibold text-white">{number}</span>}
      <div><h3 className="text-base font-semibold text-gray-800">{title}</h3><p className="mt-1 text-xs font-normal text-gray-500">{subtitle}</p></div>
    </div>
    <div className="space-y-5">{children}</div>
  </section>;
}

export default function ProductDetail({ auth, InputData, isDisabled = true, isEditMode = false, brands = [], mattypes = [], sites = [], masterUom = [] }) {
  const [showSite, setShowSite] = useState(false);
  const [showBomId, setShowBomId] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmingComplete, setConfirmingComplete] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isCompleteLoading, setIsCompleteLoading] = useState(false);
  const [completeError, setCompleteError] = useState('');
  const [completeResult, setCompleteResult] = useState(null);
  const pageProps = usePage().props;
  const pageErrors = pageProps.errors || {};
  const completeResponse = pageProps.flash?.completeResponse;
  const subMattypeOptions = ['0', '1', '2', '3'];
  const { data, setData, patch, errors, processing } = useForm({
    brand: InputData?.brand || '',
    mattype: InputData?.mattype || '',
    subMattype: InputData?.subMattype || '',
    materialId: InputData?.materialId || '',
    fgStatus: InputData?.fgStatus || 'INS',
    bomId: InputData?.bomId || '',
    bomDesc: InputData?.bomDesc || '',
    uom: InputData?.uom || '',
    finishGoods: InputData?.finishGoods || '',
    fullDescEn: InputData?.fullDescEn || '',
    fullDescTh: InputData?.fullDescTh || '',
    searchDesc: InputData?.searchDesc || '',
    site: InputData?.site || '',
    fgComponents: InputData?.fgComponents || [],
    semiFgLv2: normalizeSemiFgForBomDisplay(InputData?.semiFgLv2),
    semiFgLv1: normalizeSemiFgForBomDisplay(InputData?.semiFgLv1),
    businessSupply: InputData?.businessSupply || null,
  });
  const fgComponents = data.fgComponents || [];
  const semiFgLv2 = data.semiFgLv2 || null;
  const semiFgLv1 = data.semiFgLv1 || null;

  useEffect(() => {
    if (!completeResponse) {
      return;
    }

    setIsCompleteLoading(false);
    const resultTimer = window.setTimeout(() => {
      setCompleteResult({ type: 'success', message: 'Complete FG successfully.' });
    }, 200);

    return () => window.clearTimeout(resultTimer);
  }, [completeResponse]);
  const existingLv2 = InputData?.semiFgLv2Existing || [];
  const existingLv1 = InputData?.semiFgLv1Existing || [];
  const parentLv2 = semiFgLv2?.bomId ? semiFgLv2 : null;
  const hasAnyLv2 = !!parentLv2;
  const openExistingLevel = (scope, item) => router.get(route('existing-components.index', { scope }), {
    fgMaterialId: data.materialId, fgBomId: data.bomId,
    ...(scope === 'level1' ? { semiFgLv2BomId: item?.semiFgLv2BomId || parentLv2?.bomId || '' } : {}),
    ...(item ? { mode: 'view', componentId: item.bomId, no: item.no } : {}),
  });
  const hasSemiFgLv2 = String(semiFgLv2?.bomId || '').trim() !== '';
  const hasSemiFgLv1 = String(semiFgLv1?.bomId || '').trim() !== '';

  const getFinishGoodsValue = (mattype, subMattype) => {
    if (!mattype || subMattype === '') {
      return '';
    }

    return mattype === '1' && subMattype === '0'
      ? 'New Product'
      : 'Non New Product';
  };

  const goToPackMaterial = () => {
    router.get(route('packmaterial.fg-bom.new'), {
      ownerLevel: 'fg',
      backRoute: 'product.view',
      referentMaterialId: data.materialId,
      bomDesc: data.bomDesc,
      fgBomDesc: data.bomDesc,
      actionMode: 'create',
    });
  };

  const goToPackMaterialAction = (actionMode, item) => {
    if (item?.sourceType === 'matid') {
      router.get(route('existing-components.index', { scope: 'fg' }), {
        fgMaterialId: data.materialId, fgBomId: data.bomId, mode: actionMode === 'delete' ? 'delete' : 'view', no: item.no, componentId: item.code,
      });
      return;
    }
    router.get(route('packmaterial.fg-bom.new'), {
      ownerLevel: 'fg',
      backRoute: 'product.view',
      referentMaterialId: data.materialId,
      actionMode,
      ...(item?.code ? { componentId: item.code } : {}),
    });
  };

  const goToSemiFgLv2 = (levelData = {}) => {
    const mode = levelData.mode || (levelData.levelMaterialId ? 'view' : 'create');
    const payload = {
      mode,
      ...(levelData.levelMaterialId ? { levelMaterialId: levelData.levelMaterialId } : {}),
    };

    if (mode === 'create') {
      payload.referentMaterialId = data.materialId;
    }

    router.get(route('material-levels.semi-fg-lv2.new'), payload);
  };

  const goToSemiFgLv1 = (levelData = {}) => {
    const mode = levelData.mode || (levelData.levelMaterialId ? 'view' : 'create');
    const payload = {
      mode,
      ...(levelData.levelMaterialId ? { levelMaterialId: levelData.levelMaterialId } : {}),
    };

    if (mode === 'create') {
      payload.referentMaterialId = data.materialId;
      payload.parentLevelBomId = parentLv2?.bomId || '';
      payload.fgBomId = data.bomId;
    }

    router.get(route('material-levels.semi-fg-lv1.new'), payload);
  };

  const submit = (e) => {
    e.preventDefault();
    if (isDisabled) {
      return;
    }
    patch(route('product.update'));
  };

  const goToEdit = () => {
    router.get(route('product.edit'), {
      materialId: data.materialId,
    });
  };

  const goBackToFg = () => {
    if (!isEditMode) {
      router.get(route('dashboard'));
      return;
    }

    router.get(route('product.view'), {
      materialId: data.materialId,
    });
  };

  const openDeleteModal = (target) => {
    setDeleteError('');
    setDeleteTarget(target);
  };

  const closeDeleteModal = () => {
    setDeleteTarget(null);
  };

  const showDeleteError = (message) => {
    setDeleteError(message);
    closeDeleteModal();
  };

  const confirmDelete = () => {
    if (!deleteTarget || isDeleting) {
      return;
    }

    setDeleteError('');
    setIsDeleting(true);

    if (deleteTarget.type === 'semiFgLv2') {
      router.delete(route('packmaterial.semi-fg-lv2-bom.delete'), {
        data: {
          ownerLevel: 'semiFgLv2',
          actionMode: 'delete',
          deleteScope: 'level',
          backRoute: 'product.view',
          backMaterialId: data.materialId,
          referentMaterialId: data.materialId,
          fgMaterialId: data.materialId,
          fgBomId: data.bomId,
          bomId: deleteTarget.item?.bomId || '',
          semiFgLvBomId: deleteTarget.item?.bomId || '',
          levelMaterialId: deleteTarget.item?.id || '',
          componentId: '',
          materialIdM5: '',
        },
        preserveScroll: true,
        preserveState: 'errors',
        onError: (nextErrors) => showDeleteError(nextErrors.delete || nextErrors.componentId || nextErrors.semiFgLvBomId || 'Unable to delete Semi FG Level 2.'),
        onSuccess: closeDeleteModal,
        onFinish: () => {
          setIsDeleting(false);
        },
      });
      return;
    }

    if (deleteTarget.type === 'semiFgLv1') {
      router.delete(route('packmaterial.semi-fg-lv1-bom.delete'), {
        data: {
          ownerLevel: 'semiFgLv1',
          actionMode: 'delete',
          deleteScope: 'level',
          backRoute: 'product.view',
          backMaterialId: data.materialId,
          referentMaterialId: data.materialId,
          fgMaterialId: data.materialId,
          fgBomId: data.bomId,
          bomId: deleteTarget.item?.bomId || '',
          semiFgLvBomId: deleteTarget.item?.bomId || '',
          semiFgLv2BomId: semiFgLv2?.bomId || '',
          levelMaterialId: deleteTarget.item?.id || '',
          componentId: '',
          materialIdM4: '',
        },
        preserveScroll: true,
        preserveState: 'errors',
        onError: (nextErrors) => showDeleteError(nextErrors.delete || nextErrors.componentId || nextErrors.semiFgLvBomId || 'Unable to delete Semi FG Level 1.'),
        onSuccess: closeDeleteModal,
        onFinish: () => {
          setIsDeleting(false);
        },
      });
      return;
    }

    router.delete(route('product.delete'), {
      data: {
        materialId: data.materialId,
        fgMaterialId: data.materialId,
        bomId: data.bomId,
        fgBomId: data.bomId,
        brand: data.brand,
        mattype: data.mattype,
        subMattype: data.subMattype,
      },
      preserveScroll: true,
      preserveState: 'errors',
      onError: (nextErrors) => showDeleteError(nextErrors.delete || nextErrors.materialId || nextErrors.bomId || 'Unable to delete FG Material.'),
      onSuccess: closeDeleteModal,
      onFinish: () => {
        setIsDeleting(false);
      },
    });
  };

  const handleComplete = () => {
    setIsCompleting(true);
    setCompleteError('');
    setConfirmingComplete(false);
    setIsCompleteLoading(true);

    router.patch(route('product.complete'), {
      bomId: data.bomId,
      materialId: data.materialId,
    }, {
      preserveScroll: true,
      onSuccess: () => {
        setCompleteError('');
      },
      onError: (nextErrors) => {
        const message = nextErrors?.complete || nextErrors?.bomId || nextErrors?.materialId || '';
        setCompleteError(message);
        setIsCompleteLoading(false);
        console.log('Complete FG failed with error:', message);
        if (message !== '') {
          window.setTimeout(() => {
            setCompleteResult({ type: 'error', message });
          }, 200);
        }
      },
      onFinish: () => {
        console.log('Complete FG request finished.');
        setIsCompleting(false);
      },
    });
  };

  const normalizeStatus = (value) => String(value || '').trim().toUpperCase();
  const hasBomId = (item) => String(item?.bomId || '').trim() !== '';
  const isCompleteStatus = (value) => normalizeStatus(value) === 'COM';
  const lockedIdentityFields = isEditMode || isDisabled;
  const normalizedFgStatus = normalizeStatus(data.fgStatus);
  const hasSemiFgLv2BomId = hasBomId(semiFgLv2);
  const hasSemiFgLv1BomId = hasBomId(semiFgLv1);
  const isSemiFgLv2Complete = isCompleteStatus(semiFgLv2?.statusRow);
  const isSemiFgLv1Complete = isCompleteStatus(semiFgLv1?.statusRow);
  const isLv2Locked = ['COM', 'ETS'].includes(normalizedFgStatus) || ['COM', 'ETS'].includes(normalizeStatus(semiFgLv2?.statusRow));
  const isLv1Locked = isLv2Locked || ['COM', 'ETS'].includes(normalizeStatus(semiFgLv1?.statusRow));
  const hasLv1UnderLv2 = hasSemiFgLv1 || existingLv1.some((item) => item.semiFgLv2BomId === semiFgLv2?.bomId);
  const levelDeleteError = deleteError || pageErrors.delete || pageErrors.componentId || errors.delete || '';
  const canCompleteBySemiFgStatus =
    (!hasSemiFgLv2BomId && !hasSemiFgLv1BomId) ||
    (hasSemiFgLv2BomId && isSemiFgLv2Complete && !hasSemiFgLv1BomId) ||
    (hasSemiFgLv2BomId && isSemiFgLv2Complete && hasSemiFgLv1BomId && isSemiFgLv1Complete);
  const isFgCompleteDisabled = normalizedFgStatus === 'COM' || !canCompleteBySemiFgStatus;
  const isCompleted = ['COM', 'ETS'].includes(normalizedFgStatus);

  useEffect(() => {
    if (!isDisabled || isEditMode) {
      return;
    }

    setData((currentData) => ({
      ...currentData,
      brand: InputData?.brand || '',
      mattype: InputData?.mattype || '',
      subMattype: InputData?.subMattype || '',
      materialId: InputData?.materialId || '',
      fgStatus: InputData?.fgStatus || 'INS',
      bomId: InputData?.bomId || '',
      bomDesc: InputData?.bomDesc || '',
      uom: InputData?.uom || '',
      finishGoods: InputData?.finishGoods || '',
      fullDescEn: InputData?.fullDescEn || '',
      fullDescTh: InputData?.fullDescTh || '',
      searchDesc: InputData?.searchDesc || '',
      site: InputData?.site || '',
      fgComponents: InputData?.fgComponents || [],
      semiFgLv2: normalizeSemiFgForBomDisplay(InputData?.semiFgLv2),
      semiFgLv1: normalizeSemiFgForBomDisplay(InputData?.semiFgLv1),
      businessSupply: InputData?.businessSupply || null,
    }));
  }, [InputData, isDisabled, isEditMode]);
  
  useEffect(() => {
    let dispSite = false;
    const mattype = mattypes.find(mat => mat.code === data.mattype);
    if (mattype && mattype?.showSite) {
      dispSite = true;
    }
    let dispBomId = false;
    const mattype2 = mattypes.find(mat => mat.code === data.mattype);
    if (mattype2 && mattype2?.showBomId) {
      dispBomId = true;
    }
    setShowSite(dispSite);
    setShowBomId(dispBomId);
  }, [data.mattype]);

  useEffect(() => {
    const nextFinishGoods = getFinishGoodsValue(data.mattype, data.subMattype);
    if (data.finishGoods !== nextFinishGoods) {
      setData('finishGoods', nextFinishGoods);
    }
  }, [data.mattype, data.subMattype, data.finishGoods]);

  return (
    <AuthenticatedLayout
      user={auth.user}
      errorMessage={levelDeleteError}
      header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">FG Material - Product Detail</h2>}
      pageIdentity={{
        pageId: '4E',
      }}
    >
      <Head title="FG Material - Product Detail" />

      <div className="py-12">
        <div className="max-w-7xl mx-auto sm:px-6 lg:px-8 space-y-6">
          <DeleteDebugPanel />
          <div className="p-4 sm:p-8 bg-white shadow sm:rounded-lg">
            <form onSubmit={submit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="brand" value="Brand" />
                  <select
                    id="brand"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${lockedIdentityFields ? 'bg-gray-100' : ''}`}
                    onChange={(e) => setData('brand', e.target.value)}
                    value={data.brand}
                    disabled={lockedIdentityFields}
                  >
                    <option value="">---- Select Brand ----</option>
                    {brands?.map(o => (
                      <option key={`brand-code-${o.code}`} value={o.code}>{`${o.abb} - ${o.code}`}</option>
                    ))}
                  </select>

                  <InputError className="mt-2" message={errors.brand} />
                </div>
                <div>
                  <InputLabel htmlFor="mattype" value="Mattype" />
                  <select
                    id="mattype"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${lockedIdentityFields ? 'bg-gray-100' : ''}`}
                    onChange={(e) => setData('mattype', e.target.value)}
                    value={data.mattype}
                    disabled={lockedIdentityFields}
                  >
                    <option value="">---- Select Mattype ----</option>
                    {mattypes?.map(o => (
                      <option key={`mattype-code-${o.code}`} value={o.code}>{o.label}</option>
                    ))}
                  </select>

                  <InputError className="mt-2" message={errors.mattype} />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="subMattype" value="Sub Mattype" />
                  <select
                    id="subMattype"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${lockedIdentityFields ? 'bg-gray-100' : ''}`}
                    onChange={(e) => setData('subMattype', e.target.value)}
                    value={data.subMattype}
                    disabled={lockedIdentityFields}
                  >
                    <option value="">---- Select Sub Mattype ----</option>
                    {subMattypeOptions.map(option => (
                      <option key={`subMattype-code-${option}`} value={option}>{option}</option>
                    ))}
                  </select>

                  <InputError className="mt-2" message={errors.subMattype} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="materialId" value="Material ID FG" />

                  <TextInput
                    id="materialId"
                    className="mt-1 block w-full bg-gray-100"
                    value={data.materialId}
                    disabled
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="finishGoods" value="Finish Goods" />
                  <TextInput
                    id="finishGoods"
                    className="mt-1 block w-full bg-gray-100"
                    value={data.finishGoods}
                    readOnly
                  />

                  <InputError className="mt-2" message={errors.finishGoods} />
                </div>
                {showSite && (
                  <div>
                    <InputLabel htmlFor="site" value="Site" />
                    <select
                      id="site"
                      className={`mt-1 block w-full border-gray-300 rounded-md ${lockedIdentityFields ? 'bg-gray-100' : ''}`}
                      onChange={(e) => setData('site', e.target.value)}
                      value={data.site}
                      disabled={lockedIdentityFields}
                    >
                      <option value="">---- Select Site ----</option>
                      {sites?.map(o => (
                        <option key={`site-code-${o.value}`} value={o.value}>{`${o.value} - ${o.label}`}</option>
                      ))}
                    </select>

                    <InputError className="mt-2" message={errors.site} />
                  </div>
                )}
              </div>
              {showBomId && (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <InputLabel htmlFor="bomId" value="BOM ID For FG" />

                      <TextInput
                        id="bomId"
                        className="mt-1 block w-full bg-gray-100"
                        disabled
                        defaultValue={data.bomId}
                      />
                    </div>
                    <div>
                      <InputLabel htmlFor="bomDesc" value="Description of BOM ID" />

                      <TextInput
                        id="bomDesc"
                        className={`mt-1 block w-full ${isDisabled ? 'bg-gray-100' : ''}`}
                        value={data.bomDesc}
                        onChange={(e) => setData('bomDesc', e.target.value)}
                        disabled={isDisabled}
                      />
                    </div>
                  </div>
                </>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="searchDesc" value="Search Description" />

                  <TextInput
                    id="searchDesc"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${isDisabled ? 'bg-gray-100' : ''}`}
                    value={data.searchDesc}
                    maxLength="40"
                    onChange={(e) => setData('searchDesc', e.target.value)}
                    disabled={isDisabled}
                  />

                  <InputError className="mt-2" message={errors.searchDesc} />
                </div>
                <div>
                  <InputLabel htmlFor="bomStatus" value="FG Status" />

                  <TextInput
                    id="bomStatus"
                    className="mt-1 block w-full bg-gray-100"
                    disabled
                    value={data.fgStatus}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="fullDescEn" value="Full Description (EN)" />

                  <TextInput
                    id="fullDescEn"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${isDisabled ? 'bg-gray-100' : ''}`}
                    value={data.fullDescEn}
                    maxLength="40"
                    onChange={(e) => setData('fullDescEn', e.target.value)}
                    disabled={isDisabled}
                  />

                  <InputError className="mt-2" message={errors.fullDescEn} />
                </div>
                <div>
                  <InputLabel htmlFor="fullDescTh" value="Full Description (TH)" />

                  <TextInput
                    id="fullDescTh"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${isDisabled ? 'bg-gray-100' : ''}`}
                    value={data.fullDescTh}
                    maxLength="40"
                    onChange={(e) => setData('fullDescTh', e.target.value)}
                    disabled={isDisabled}
                  />

                  <InputError className="mt-2" message={errors.fullDescTh} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="uom" value="UOM" />
                  <select
                    id="uom"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${isDisabled ? 'bg-gray-100' : ''}`}
                    onChange={(e) => setData('uom', e.target.value)}
                    defaultValue={data.uom}
                    disabled={isDisabled}
                  >
                    <option value="">---- Select UOM ----</option>
                    {masterUom?.map((o) => {
                      const value = o.value ?? o.code;
                      const label = o.label ?? o.description_uom ?? value;
                      return (
                        <option key={`uom-code-${value}`} value={value}>{`${value} - ${label}`}</option>
                      );
                    })}
                  </select>

                  <InputError className="mt-2" message={errors.uom} />
                </div>
              </div>
              {isDisabled && (
                <>
                  <div className="mt-8">
                    <BomZone title="FG Components" subtitle="Materials that make up this finished good">
                    {[
                      {
                        key: 'existing',
                        onAdd: InputData?.existingComponentsAvailability?.ready ? () => router.get(route('existing-components.index', { scope: 'fg' }), { fgMaterialId: data.materialId, fgBomId: data.bomId }) : undefined,
                        title: 'From existing',
                        addLabel: '+ ADD COMPONENT EXISTING',
                        items: fgComponents.filter((item) => item.sourceType === 'matid'),
                        emptyMessage: 'No existing FG components yet.',
                      },
                      {
                        key: 'new',
                        title: 'New components',
                        addLabel: '+ ADD COMPONENT NEW',
                        onAdd: goToPackMaterial,
                        items: fgComponents.filter((item) => item.sourceType !== 'matid'),
                        emptyMessage: 'No new FG components yet.',
                      },
                    ].map((section) => (
                      <div key={section.key} className={section.key === 'new' ? 'border-t border-gray-100 pt-5' : ''}>
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                          <h4 className="text-sm font-semibold text-gray-700">{section.title}</h4>
                          {section.key === 'existing' ? <SecondaryButton permission="B002" className="text-green-900" type="button" onClick={section.onAdd} disabled={!section.onAdd || isCompleted}>{section.addLabel}</SecondaryButton> : <SuccessButton permission="B003" type="button" onClick={section.onAdd} disabled={!section.onAdd || isCompleted}>{section.addLabel}</SuccessButton>}
                        </div>
                        <div className="overflow-x-auto bg-white shadow-sm sm:rounded-lg">
                          <table className="w-full text-sm text-left rtl:text-right text-gray-800">
                            {section.items.length > 0 && <thead className="text-xs font-medium uppercase tracking-wide text-gray-500">
                              <tr>
                                <th scope="col" className="px-6 py-3" width="50">#</th>
                                <th scope="col" className="px-6 py-3" width="220">Material ID</th>
                                <th scope="col" className="px-6 py-3">Description</th>
                                <th scope="col" className="px-6 py-3 text-center" width="180">Action</th>
                              </tr>
                            </thead>}
                            <tbody>
                              {section.items.length === 0 ? (
                                <tr>
                                  <td colSpan="4" className="rounded-lg border border-dashed border-gray-200 px-6 py-4 text-center font-normal text-gray-500">{section.emptyMessage}</td>
                                </tr>
                              ) : section.items.map((item, index) => (
                                <tr key={`${section.key}-${item.code}`}>
                                  <th scope="row" className="px-6 py-4">{index + 1}</th>
                                  <td className="px-6 py-4">{item.code}</td>
                                  <td className="px-6 py-4">{item.label}</td>
                                  <td className="px-6 py-4">
                                    <div className="flex flex-nowrap items-center justify-end gap-2 whitespace-nowrap">
                                      {!isCompleted && item.sourceType !== 'matid' ? (
                                        <PrimaryButton permission="B014" type="button" onClick={() => goToPackMaterialAction('edit', item)}>EDIT</PrimaryButton>
                                      ) : (
                                        <SecondaryButton permission={item.sourceType === "matid" ? "B012" : "B014"} type="button" onClick={() => goToPackMaterialAction('view', item)}>VIEW</SecondaryButton>
                                      )}
                                      <DangerButton permission={item.sourceType === "matid" ? "B013" : "B015"} type="button" onClick={() => goToPackMaterialAction('delete', item)} disabled={isCompleted || (item.sourceType === 'matid' && (!canChangeComponent(item, auth.user)))}>DELETE</DangerButton>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                    </BomZone>
                  </div>
                  {data?.mattype === '1' && (
                    <BomZone title="Semi FG Level 2" number="2" subtitle="Always available">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3"><h4 className="text-sm font-semibold text-gray-700">From existing</h4>
                      <SecondaryButton className="text-green-900" type="button" disabled={isCompleted || isLv2Locked || !InputData?.existingLevelAvailability?.level2?.ready} permission="B004" onClick={() => openExistingLevel('level2')}>CREATE SEMI FG LEVEL 2 BY EXISTING</SecondaryButton></div>
                      {!InputData?.existingLevelAvailability?.level2?.ready && <p className="mt-3 text-sm text-gray-500">ยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ</p>}
                      <div className="mt-3 space-y-2">{existingLv2.map((item) => <div key={item.bomId} className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"><div className="min-w-0"><p className="break-all text-sm font-semibold text-green-900">{item.id}</p><p className="mt-1 break-all text-xs font-normal text-gray-500">{item.bomId} · {item.bomDesc}</p></div><SecondaryButton type="button" permission="B016" onClick={() => openExistingLevel('level2', item)}>VIEW / DELETE</SecondaryButton></div>)}</div>
                    </div>
                    <div className="space-y-4 border-t border-gray-100 pt-5">
                      <div className="flex items-center justify-between gap-3"><h4 className="text-sm font-semibold text-gray-700">New</h4>{semiFgLv2?.statusRow && <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-800">STATUS: {semiFgLv2.statusRow}</span>}</div>
                      {hasSemiFgLv2 ? (
                        <div className="space-y-3 rounded-xl border border-gray-100 bg-gray-50 p-4">
                          <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                              <div>
                                <InputLabel htmlFor="semiFgLv2BomId" value="SEMI FG LV2 BOM ID" />
                                <TextInput
                                  id="semiFgLv2BomId"
                                  className="mt-1 block w-full bg-gray-100"
                                  value={semiFgLv2.bomId}
                                  disabled
                                />
                              </div>
                              <div>
                                <InputLabel htmlFor="semiFgLv2BomDesc" value="SEMI FG LV2 BOM Description" />
                                <TextInput
                                  id="semiFgLv2BomDesc"
                                  className="mt-1 block w-full bg-gray-100"
                                  value={semiFgLv2.bomDesc}
                                  disabled
                                />
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <DangerButton
                              type="button"
                              permission="B017" onClick={() => openDeleteModal({ type: 'semiFgLv2', item: semiFgLv2, label: 'Semi FG Level 2' })}
                              disabled={isLv2Locked || hasLv1UnderLv2}
                              aria-describedby={hasLv1UnderLv2 ? 'lv2-delete-dependency' : undefined}
                            >
                              DELETE SEMI FG LV2
                            </DangerButton>
                            <SecondaryButton
                              type="button"
                              permission="B018" onClick={() => goToSemiFgLv2({
                                mode: 'view',
                                levelMaterialId: semiFgLv2.id,
                              })}
                              disabled={!isDisabled}
                            >
                              View Semi FG Level 2
                            </SecondaryButton>
                          </div>
                          {hasLv1UnderLv2 && <p id="lv2-delete-dependency" role="status" className="text-sm text-gray-600">ต้องลบ Semi FG Level 1 ที่ผูกอยู่ใต้ Level 2 นี้ออกก่อน ทั้ง New และ From existing</p>}
                        </div>
                      ) : (
                        <SuccessButton type="button" permission="B005" onClick={() => goToSemiFgLv2()} disabled={!isDisabled || isCompleted}>
                          CREATE SEMI FG LEVEL 2 NEW
                        </SuccessButton>
                      )}
                    </div>
                    </BomZone>
                  )}
                  {data?.mattype === '1' && hasAnyLv2 && <div className="border-l-2 border-green-200 pl-3"><p className="inline-flex rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-800">Level 1 unlocked · Semi FG Level 2 New created</p></div>}
                  {data?.mattype === '1' && (
                    <BomZone title="Semi FG Level 1" number="1" subtitle={hasAnyLv2 ? 'Ready to create' : 'Create Semi FG Level 2 New first'}>
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-3"><h4 className="text-sm font-semibold text-gray-700">From existing</h4>
                      <SecondaryButton className="text-green-900" type="button" disabled={isCompleted || isLv1Locked || !hasAnyLv2 || !InputData?.existingLevelAvailability?.level1?.ready} permission="B006" onClick={() => openExistingLevel('level1')}>CREATE SEMI FG LEVEL 1 BY EXISTING</SecondaryButton></div>
                      {!hasAnyLv2 && <p className="mt-3 text-sm text-gray-500">Create Semi FG Level 2 New first.</p>}
                      <div className="mt-3 space-y-2">{existingLv1.map((item) => <div key={`${item.semiFgLv2BomId}-${item.bomId}`} className="flex flex-wrap items-center justify-between gap-3 border-t pt-3"><div className="min-w-0"><p className="break-all text-sm font-semibold text-green-900">{item.id}</p><p className="mt-1 break-all text-xs font-normal text-gray-500">{item.bomId} · {item.bomDesc}</p></div><SecondaryButton type="button" permission="B019" onClick={() => openExistingLevel('level1', item)}>VIEW / DELETE</SecondaryButton></div>)}</div>
                    </div>
                    <div className="space-y-4 border-t border-gray-100 pt-5">
                      <div className="flex items-center justify-between gap-3"><h4 className="text-sm font-semibold text-gray-700">New</h4>{semiFgLv1?.statusRow && <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-800">STATUS: {semiFgLv1.statusRow}</span>}</div>
                      {hasSemiFgLv1 ? (
                        <div className="space-y-3 rounded-xl border border-gray-100 bg-gray-50 p-4">
                          <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                              <div>
                                <InputLabel htmlFor="semiFgLv1BomId" value="SEMI FG LV1 BOM ID" />
                                <TextInput
                                  id="semiFgLv1BomId"
                                  className="mt-1 block w-full bg-gray-100"
                                  value={semiFgLv1.bomId}
                                  disabled
                                />
                              </div>
                              <div>
                                <InputLabel htmlFor="semiFgLv1BomDesc" value="SEMI FG LV1 BOM Description" />
                                <TextInput
                                  id="semiFgLv1BomDesc"
                                  className="mt-1 block w-full bg-gray-100"
                                  value={semiFgLv1.bomDesc}
                                  disabled
                                />
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <DangerButton
                              type="button"
                              permission="B021" onClick={() => openDeleteModal({ type: 'semiFgLv1', item: semiFgLv1, label: 'Semi FG Level 1' })}
                              disabled={isLv1Locked}
                            >
                              DELETE SEMI FG LV1
                            </DangerButton>
                            <SecondaryButton
                              type="button"
                              permission="B020" onClick={() => goToSemiFgLv1({
                                mode: 'view',
                                levelMaterialId: semiFgLv1.id,
                              })}
                              disabled={!isDisabled}
                            >
                              View Semi FG Level 1
                            </SecondaryButton>
                          </div>
                        </div>
                      ) : (
                        <SuccessButton type="button" permission="B007" onClick={() => goToSemiFgLv1()} disabled={!isDisabled || !hasAnyLv2 || isCompleted || isLv2Locked}>
                          CREATE SEMI FG LEVEL 1 NEW
                        </SuccessButton>
                      )}
                      {!hasAnyLv2 && (
                        <div className="text-sm text-gray-500">Create Semi FG Level 2 New first.</div>
                      )}
                    </div>
                    </BomZone>
                  )}
                </>
              )}
              <div className="flex items-center justify-center gap-4">
                <SecondaryButton type="button" permission="B008" onClick={goBackToFg}>
                  {isEditMode ? 'BACK TO FG' : 'BACK'}
                </SecondaryButton>
                {isDisabled ? (
                  <>
                    <PrimaryButton type="button" permission="B009" onClick={goToEdit} disabled={data.fgStatus === 'COM'}>Edit FG</PrimaryButton>
                    <DangerButton type="button" permission="B010" onClick={() => openDeleteModal({ type: 'fg', item: data, label: 'FG Material' })} disabled={data.fgStatus === 'COM'}>DELETE FG</DangerButton>
                    <SuccessButton permission="B011" type="button" onClick={() => { setCompleteError(''); setConfirmingComplete(true); }} disabled={isFgCompleteDisabled || isCompleting}>Complete</SuccessButton>
                  </>
                ) : (
                  <SuccessButton permission="B001" disabled={processing}>Save FG</SuccessButton>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>

      <Modal show={Boolean(deleteTarget)} maxWidth="lg" onClose={closeDeleteModal}>
        <div className="p-6 space-y-6">
          <h2 className="text-lg font-medium text-gray-900">Delete {deleteTarget?.label}</h2>
          <p className="text-sm text-gray-600">
            Are you sure you want to delete {deleteTarget?.item?.bomId || deleteTarget?.item?.id || deleteTarget?.item?.materialId || data.materialId || 'this item'}?
          </p>
          <div className="flex justify-end gap-3">
            <SecondaryButton type="button" onClick={closeDeleteModal} disabled={processing || isDeleting}>
              Cancel
            </SecondaryButton>
            <DangerButton type="button" onClick={confirmDelete} disabled={processing || isDeleting}>
              Delete
            </DangerButton>
          </div>
        </div>
      </Modal>
      <Modal show={confirmingComplete} maxWidth="lg" onClose={() => !isCompleting && setConfirmingComplete(false)}>
        <div className="p-6 space-y-6">
          <h2 className="text-lg font-medium text-gray-900">Complete FG</h2>
          <p className="text-sm text-gray-600">ข้อมูลของคุณพร้อมขึ้นระบบ SAP แล้วใช่ไหม</p>
          <InputError className="mt-2" message={completeError} />
          <div className="flex justify-end gap-3">
            <SecondaryButton type="button" onClick={() => setConfirmingComplete(false)} disabled={isCompleting}>Cancel</SecondaryButton>
            <SuccessButton permission="B011" type="button" onClick={handleComplete} disabled={isCompleting}>Confirm</SuccessButton>
          </div>
        </div>
      </Modal>
      <Modal show={isCompleteLoading} maxWidth="sm" closeable={false}>
        <div className="p-6 text-center space-y-4">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" />
          <h2 className="text-xl font-semibold text-gray-900">Processing...</h2>
          <p className="text-gray-600">Please wait while Complete FG is being processed.</p>
        </div>
      </Modal>
      <Modal show={Boolean(completeResult)} maxWidth={completeResult?.type === 'error' ? '2xl' : 'md'} panelClassName={completeResult?.type === 'error' ? '!rounded-2xl' : ''}>
        {completeResult?.type === 'error' ? (
          <DatabaseErrorContent
            message={completeResult.message}
            procedure={completeResult.procedure}
            onClose={() => setCompleteResult(null)}
          />
        ) : (
        <div className="p-6 space-y-4">
          <h2 className={`text-xl font-semibold ${completeResult?.type === 'success' ? 'text-green-700' : 'text-red-700'}`}>
            {capitalizeFirstLetter(completeResult?.type)}
          </h2>
          <p className="text-gray-700">{completeResult?.message}</p>
          <div className="flex justify-end border-t pt-4">
            <PrimaryButton type="button" onClick={() => setCompleteResult(null)}>OK</PrimaryButton>
          </div>
        </div>
        )}
      </Modal>
    </AuthenticatedLayout>
  );
}
