import DatabaseErrorContent from '@/Components/DatabaseErrorContent';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import SuccessButton from '@/Components/SuccessButton';
import TextInput from '@/Components/TextInput';
import DangerButton from '@/Components/DangerButton';
import Modal from '@/Components/Modal';
import { getAxiosErrorMessage, getResponseErrorMessage } from '@/Utils/apiError';
import { useEffect, useState } from 'react';
import { capitalizeFirstLetter } from '@/Utils/capitalizeFirstLetter';

const EMPTY_COMPONENTS = [];

export default function MaterialLevelForm({
  auth,
  title,
  headerTitle,
  pageIdentity = null,
  InputData,
  mattypes = [],
  subMattypes = [],
  uoms = [],
  components = [],
  submitRoute,
  backRoute,
  createComponentRoute,
  completeRoute = '',
  levelKey,
  levelRoute,
  fixedMattypeDisplayValue = '',
  subMattypeOptions = null,
  allowSubMattypeSelection = false,
  enableSubMattypeGenerate = false,
  generateRoute = '',
  showLevelBomFields = false,
  levelBomIdLabel = 'Level BOM ID',
  levelBomDescLabel = 'Level BOM Description',
  parentLevelBomIdLabel = 'Parent Level BOM ID',
  parentLevelBomDescLabel = 'Parent Level BOM Description',
  showParentLevelBomFields = false,
  levelIdLabel = '',
  searchDescLabel = 'Search Description',
  fullDescEnLabel = 'Full Description (EN)',
  fullDescThLabel = 'Full Description (TH)',
  componentLegend = '',
  createComponentLabel = 'Add Component',
  showStorageTable = true,
  showComponentSectionWhenNotView = false,
  hideSubMattypeOnView = false,
  disableSubMattypeOnEdit = false,
  semiFgLv2 = null,
  fgDetail = null,
}) {
  const pageProps = usePage().props;
  const { overviewFlow } = pageProps;
  InputData = { ...InputData, ...overviewFlow?.fields };
  if ([3, 5].includes(overviewFlow?.action)) {
    InputData = { ...InputData, levelBomId: '', levelMaterialId: '', materialId: '', searchDesc: '', fullDescEn: '', fullDescTh: '', uom: '', subMattype: '', statusRow: '', fgDetail: { ...InputData?.fgDetail, [levelKey]: {} } };
    components = EMPTY_COMPONENTS;
  }
  const [componentRows, setComponentRows] = useState(components);
  const [isGeneratingLevelData, setIsGeneratingLevelData] = useState(false);
  const [confirmingComplete, setConfirmingComplete] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);
  const [isCompleteLoading, setIsCompleteLoading] = useState(false);
  const [completeError, setCompleteError] = useState('');
  const [completeResult, setCompleteResult] = useState(null);
  const pageErrors = pageProps?.errors || {};
  const completeResponse = pageProps?.flash?.completeResponse;
  const completeLabel = levelKey === 'semiFgLv1'
    ? 'Complete Semi FG LV1'
    : levelKey === 'semiFgLv2'
      ? 'Complete Semi FG LV2'
      : 'Complete Semi FG';
  const mode = InputData?.mode || (InputData?.materialId ? 'view' : 'create');
  const isViewMode = mode === 'view';
  const isEditMode = mode === 'edit';
  const isCreateMode = mode === 'create';
  const isSubMattypeReadOnly = isViewMode || (disableSubMattypeOnEdit && isEditMode);

  useEffect(() => {
    if (!completeResponse) {
      return;
    }

    setIsCompleteLoading(false);
    const resultTimer = window.setTimeout(() => {
      setCompleteResult({ type: 'success', message: `${completeLabel} successfully.` });
    }, 200);

    return () => window.clearTimeout(resultTimer);
  }, [completeLabel, completeResponse]);

  const { data, setData, patch, processing, errors, setError, clearErrors } = useForm({
    mode,
    overviewToken: overviewFlow?.token || '',
    fgDetail: InputData?.fgDetail || {},
    fgMaterialId: InputData?.fgMaterialId || InputData?.referentMaterialId || '',
    referentMaterialId: InputData?.referentMaterialId || InputData?.fgMaterialId || '',
    fgBomId: InputData?.fgBomId || '',
    fgBomDesc: InputData?.fgBomDesc || '',
    parentMattype: InputData?.parentMattype || '',
    parentSubMattype: InputData?.parentSubMattype || '',
    parentLevelBomId: InputData?.parentLevelBomId || '',
    parentLevelBomDesc: InputData?.parentLevelBomDesc || '',
    mattype: InputData?.mattype || '',
    subMattype: InputData?.subMattype || '',
    levelBomId: InputData?.levelBomId || InputData?.bomId || '',
    levelBomDesc: InputData?.levelBomDesc || '',
    materialId: InputData?.materialId || '',
    searchDesc: InputData?.searchDesc || '',
    fullDescEn: InputData?.fullDescEn || '',
    fullDescTh: InputData?.fullDescTh || '',
    uom: InputData?.uom || '',
    statusRow: InputData?.statusRow || '',
    components: components,
    fg_bom_id: semiFgLv2?.fg_bom_id || '',
    semi_fg_lv2_id: InputData?.semi_fg_lv2_id || semiFgLv2?.semi_fg_lv2_id || '',
    fgMaterialDesc: fgDetail?.search_description || '',
  });
  const mergedErrors = {
    ...pageErrors,
    ...errors,
  };
  const effectiveSubMattypeOptions = subMattypeOptions || subMattypes;
  const subMattypeDisplayValue = effectiveSubMattypeOptions?.find((item) => String(item.code) === String(data.subMattype))?.label || data.subMattype || '';

  const submit = (e) => {
    e.preventDefault();
    const { statusRow, ...payload } = data;

    router.patch(route(submitRoute), payload, {
      preserveScroll: true,
      preserveState: overviewFlow ? 'errors' : false,
    });
  };

  const handleSubMattypeChange = async (nextSubMattype) => {
    setData('subMattype', nextSubMattype);

    if (!enableSubMattypeGenerate || !generateRoute || isViewMode) {
      return;
    }

    setData('levelBomId', '');
    setData('materialId', '');
    clearErrors('subMattype', 'levelBomId', 'materialId');

    if (!nextSubMattype) {
      return;
    }

    setIsGeneratingLevelData(true);

    try {
      const response = await fetch(route(generateRoute, {
        fgMaterialId: data.fgMaterialId,
        fgBomId: data.fgBomId,
        mattype: data.mattype || fixedMattypeDisplayValue || '',
        subMattype: nextSubMattype,
      }), {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(await getResponseErrorMessage(response, 'Unable to generate Semi FG Lv data.'));
      }

      const payload = await response.json();
      const nextLevelBomId = payload?.levelBomId || '';
      const nextMaterialId = payload?.materialId || '';

      setData('levelBomId', nextLevelBomId);
      setData('materialId', nextMaterialId);
      clearErrors('levelBomId', 'materialId');
    } catch (error) {
      setData('levelBomId', '');
      setData('materialId', '');
      setError('subMattype', getAxiosErrorMessage(error, 'Unable to generate Semi FG Lv data.'));
    } finally {
      setIsGeneratingLevelData(false);
    }
  };

  useEffect(() => {
    setComponentRows(components);
  }, [components]);

  useEffect(() => {
    setData('components', componentRows);
  }, [componentRows]);

  useEffect(() => {
    setData('statusRow', InputData?.statusRow || '');
  }, [InputData?.statusRow]);

  const buildNextFgDetail = () => {
    const nextFgDetail = {
      ...data.fgDetail,
    };

    const hasLevelDetail = !!(
      data.levelBomId ||
      data.levelBomDesc ||
      data.materialId ||
      data.searchDesc ||
      data.fullDescEn ||
      data.fullDescTh ||
      data.uom ||
      componentRows.length
    );

    if (levelKey && hasLevelDetail) {
      nextFgDetail[levelKey] = {
        bomId: data.levelBomId,
        bomDesc: data.levelBomDesc,
        id: data.materialId,
        desc: data.searchDesc,
        searchDesc: data.searchDesc,
        fullDescEn: data.fullDescEn,
        fullDescTh: data.fullDescTh,
        uom: data.uom,
        components: componentRows,
      };
    }

    return nextFgDetail;
  };

  const buildLevelLookupPayload = (nextMode = mode) => ({
    mode: nextMode,
    levelMaterialId: data.materialId || '',
    fgMaterialId: data.fgMaterialId, referentMaterialId: data.fgMaterialId, fgBomId: data.fgBomId,
    levelBomId: data.levelBomId, parentLevelBomId: data.parentLevelBomId,
  });

  const buildSemiFgLv2ComponentPayload = (actionMode, item = {}) => ({
    ownerLevel: 'semiFgLv2',
    actionMode,
    backRoute: levelRoute,
    levelMaterialId: data.materialId || data.levelMaterialId || '',
    backMaterialId: data.levelMaterialId || data.materialId || '',
    referentMaterialId: data.fgMaterialId || data.referentMaterialId || '',
    ...(actionMode !== 'create' && item?.code ? { componentId: item.code } : {}),
  });

  const buildSemiFgLv1ComponentPayload = (actionMode, item = {}) => ({
    ownerLevel: 'semiFgLv1',
    fgMaterialId: data.fgMaterialId, fgBomId: data.fgBomId,
    semiFgLvBomId: data.levelBomId, semiFgLv2BomId: data.parentLevelBomId,
    actionMode,
    backRoute: levelRoute,
    levelMaterialId: data.materialId || data.levelMaterialId || '',
    backMaterialId: data.levelMaterialId || data.materialId || '',
    referentMaterialId: data.fgMaterialId || data.referentMaterialId || '',
    ...(actionMode !== 'create' && item?.code ? { componentId: item.code } : {}),
  });

  const goCreateComponent = () => {
    if (levelKey === 'semiFgLv2') {
      router.get(route('packmaterial.semi-fg-lv2-bom.new'), buildSemiFgLv2ComponentPayload('create'));
      return;
    }

    if (levelKey === 'semiFgLv1') {
      router.get(route('packmaterial.semi-fg-lv1-bom.new'), buildSemiFgLv1ComponentPayload('create'));
      return;
    }

    if (!createComponentRoute) {
      return;
    }

    const createPayload = {
      fgMaterialId: data.fgMaterialId,
      fgBomId: data.fgBomId,
      fgBomDesc: data.fgBomDesc,
      semiFgLvBomId: data.levelBomId || '',
      semiFgLvBomDesc: data.levelBomDesc || '',
      actionMode: 'create',
    };

    Object.assign(createPayload, {
      fgDetail: buildNextFgDetail(),
      components: componentRows,
    });

    if (!isCreateMode) {
      Object.assign(createPayload, {
        levelBomId: data.levelBomId,
        levelBomDesc: data.levelBomDesc,
        materialId: data.materialId,
        searchDesc: data.searchDesc,
        fullDescEn: data.fullDescEn,
        fullDescTh: data.fullDescTh,
        uom: data.uom,
        ownerDetail: {
          bomId: data.levelBomId,
          bomDesc: data.levelBomDesc,
          id: data.materialId,
          desc: data.searchDesc,
          searchDesc: data.searchDesc,
          fullDescEn: data.fullDescEn,
          fullDescTh: data.fullDescTh,
          uom: data.uom,
        },
      });
    }

    router.get(route(createComponentRoute), createPayload);
  };

  const goExistingComponent = (item, actionMode = 'view') => router.get(route('existing-components.index', { scope: levelKey === 'semiFgLv1' ? 'semi1' : 'semi2' }), {
    fgMaterialId: data.fgMaterialId, fgBomId: data.fgBomId,
    ...(levelKey === 'semiFgLv1' ? { semiFgLv1BomId: data.levelBomId, semiFgLv2BomId: data.parentLevelBomId } : { semiFgLv2BomId: data.levelBomId }),
    ...(item ? { mode: actionMode, componentId: item.code, no: item.no } : {}),
  });

  const goComponentAction = (actionMode, item = {}) => {
    if (item.sourceType === 'matid') { goExistingComponent(item, actionMode === 'delete' ? 'delete' : 'view'); return; }
    if (levelKey === 'semiFgLv2') {
      router.get(route('packmaterial.semi-fg-lv2-bom.new'), buildSemiFgLv2ComponentPayload(actionMode, item));
      return;
    }

    if (levelKey === 'semiFgLv1') {
      router.get(route('packmaterial.semi-fg-lv1-bom.new'), buildSemiFgLv1ComponentPayload(actionMode, item));
      return;
    }

    if (!createComponentRoute) {
      return;
    }
    router.get(route(createComponentRoute), {
      fgMaterialId: data.fgMaterialId,
      fgBomId: data.fgBomId,
      fgBomDesc: data.fgBomDesc,
      semiFgLvBomId: data.levelBomId || '',
      semiFgLvBomDesc: data.levelBomDesc || '',
      levelBomId: data.levelBomId,
      levelBomDesc: data.levelBomDesc,
      materialId: data.materialId,
      fgDetail: buildNextFgDetail(),
      components: componentRows,
      ownerDetail: {
        bomId: data.levelBomId,
        bomDesc: data.levelBomDesc,
        id: data.materialId,
        desc: data.searchDesc,
        searchDesc: data.searchDesc,
        fullDescEn: data.fullDescEn,
        fullDescTh: data.fullDescTh,
        uom: data.uom,
      },
      actionMode,
      componentId: item.code || '',
      searchDesc: item.searchDesc || item.label || '',
      fullDescEn: item.fullDescEn || item.label || '',
      fullDescTh: item.fullDescTh || item.label || '',
      uom: item.uom || '',
      productCat: item.productCat || data.productCat || (item.code ? item.code.slice(0, 2) : ''),
      productSubCat: item.productSubCat || data.productSubCat || (item.code ? item.code.slice(0, 4) : ''),
    });
  };

  const goBack = () => {
    if (overviewFlow?.returnUrl) { router.get(overviewFlow.returnUrl); return; }
    if (isEditMode && levelRoute) {
      router.get(route(levelRoute), buildLevelLookupPayload('view'));
      return;
    }

    if (backRoute === 'product.view') {
      const backMaterialId = data.fgMaterialId || data.referentMaterialId || data.fgDetail?.materialId || data.materialId;
      router.get(route(backRoute), {
        materialId: backMaterialId,
      });
      return;
    }

    window.history.back();
  };

  const goToEdit = () => {
    if (!levelRoute) {
      return;
    }

    router.get(route(levelRoute), buildLevelLookupPayload('edit'));
  };

  const openCompleteModal = () => {
    setCompleteError('');
    setConfirmingComplete(true);
  };

  const closeCompleteModal = () => {
    if (isCompleting) {
      return;
    }

    setConfirmingComplete(false);
    setCompleteError('');
  };

  const showCompleteResult = (type, message) => {
    setIsCompleteLoading(false);
    window.setTimeout(() => {
      setCompleteResult({ type, message });
    }, 200);
  };

  const handleComplete = () => {
    if (!completeRoute) {
      return;
    }

    setIsCompleting(true);
    setCompleteError('');
    setConfirmingComplete(false);
    setIsCompleteLoading(true);

    router.patch(route(completeRoute), {
      fgBomId: data.fgBomId,
      levelMaterialId: data.materialId,
      levelBomId: data.levelBomId,
      parentLevelBomId: data.parentLevelBomId,
    }, {
      preserveScroll: true,
      onSuccess: () => {
        setCompleteError('');
      },
      onError: (nextErrors) => {
        const message = nextErrors?.complete || nextErrors?.fgBomId || nextErrors?.levelMaterialId || nextErrors?.levelBomId || nextErrors?.parentLevelBomId || `Unable to ${completeLabel}.`;
        setCompleteError(message);
        showCompleteResult('error', message);
      },
      onFinish: () => {
        setIsCompleting(false);
      },
    });
  };

  const backLabel = isEditMode
    ? `Back to ${title}`
    : backRoute === 'product.view'
      ? 'Back to FG'
      : 'Back';
  const showCompleteButton = isViewMode && completeRoute;
  const normalizedStatusRow = String(data.statusRow || '').trim().toUpperCase();
  const isCompleteDisabled = isCompleting || normalizedStatusRow !== 'INS';
  const isSemiFgCompleted = ['semiFgLv1', 'semiFgLv2'].includes(levelKey) && normalizedStatusRow === 'COM';
  const saveError = !isViewMode ? (mergedErrors.save || mergedErrors.materialId || mergedErrors.levelBomId || '') : '';

  return (
    <AuthenticatedLayout
      user={auth.user}
      header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">{headerTitle}</h2>}
      pageIdentity={pageIdentity}
    >
      <Head title={headerTitle} />

      <div className="py-12">
        <div className="max-w-7xl mx-auto sm:px-6 lg:px-8 space-y-2">
          <div className="p-4 sm:p-8 bg-white shadow sm:rounded-lg">
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="fgMaterialId" value="FG Material ID" />
                  <TextInput
                    id="fgMaterialId"
                    className="mt-1 block w-full bg-gray-100"
                    value={data.fgMaterialId}
                    disabled
                  />
                </div>
                <div>
                  <InputLabel htmlFor="fgBomId" value="FG Search Description" />
                  <TextInput
                    id="fgBomId"
                    className="mt-1 block w-full bg-gray-100"
                    value={data.fgMaterialDesc}
                    disabled
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="fgBomId" value="FG BOM ID" />
                  <TextInput
                    id="fgBomId"
                    className="mt-1 block w-full bg-gray-100"
                    value={data.fgBomId}
                    disabled
                  />
                </div>
                <div>
                  <InputLabel htmlFor="fgBomDesc" value="FG BOM Description" />
                  <TextInput
                    id="fgBomDesc"
                    className="mt-1 block w-full bg-gray-100"
                    value={data.fgBomDesc}
                    disabled
                  />
                </div>
              </div>
              {showStorageTable && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <InputLabel htmlFor="storageTable" value="Storage Table" />
                    <TextInput
                      id="storageTable"
                      className="mt-1 block w-full bg-gray-100"
                      value={InputData?.storageTable || ''}
                      disabled
                    />
                  </div>
                </div>
              )}
              {showParentLevelBomFields && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <InputLabel htmlFor="parentLevelBomId" value={parentLevelBomIdLabel} />
                    <TextInput
                      id="parentLevelBomId"
                      className="mt-1 block w-full bg-gray-100"
                      value={data.parentLevelBomId}
                      disabled
                    />
                  </div>
                  <div>
                    <InputLabel htmlFor="parentLevelBomDesc" value={parentLevelBomDescLabel} />
                    <TextInput
                      id="parentLevelBomDesc"
                      className="mt-1 block w-full bg-gray-100"
                      value={data.parentLevelBomDesc}
                      disabled
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-8 bg-white shadow sm:rounded-lg">
            <form onSubmit={submit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="mattype" value="Mattype" />
                  {fixedMattypeDisplayValue ? (
                    <TextInput
                      id="mattype"
                      className="mt-1 block w-full bg-gray-100"
                      value={fixedMattypeDisplayValue}
                      disabled
                    />
                  ) : (
                    <select
                      id="mattype"
                      className={`mt-1 block w-full border-gray-300 rounded-md ${data.mattype ? 'bg-gray-100' : ''}`}
                      onChange={(e) => setData('mattype', e.target.value)}
                      defaultValue={data.mattype}
                      disabled
                    >
                      <option value="">---- Select Mattype ----</option>
                      {mattypes?.map((o) => (
                        <option key={`mattype-code-${o.code}`} value={o.code}>{o.label}</option>
                      ))}
                    </select>
                  )}
                  <InputError className="mt-2" message={errors.mattype} />
                </div>
                {!(hideSubMattypeOnView && isViewMode) && (
                  <div>
                    <InputLabel htmlFor="subMattype" value="Sub Mattype" />
                    {isSubMattypeReadOnly ? (
                      <TextInput
                        id="subMattype"
                        className="mt-1 block w-full bg-gray-100 text-gray-500 cursor-not-allowed"
                        value={subMattypeDisplayValue}
                        disabled
                      />
                    ) : (
                      <select
                        id="subMattype"
                        className="mt-1 block w-full border-gray-300 rounded-md"
                        onChange={(e) => handleSubMattypeChange(e.target.value)}
                        defaultValue={data.subMattype}
                        disabled={!allowSubMattypeSelection || isGeneratingLevelData}
                      >
                        <option value="">---- Select Sub Mattype ----</option>
                        {effectiveSubMattypeOptions?.map((o) => (
                          <option key={`subMattype-code-${o.code}`} value={o.code}>{o.label}</option>
                        ))}
                      </select>
                    )}
                    <InputError className="mt-2" message={errors.subMattype} />
                  </div>
                )}
              </div>

              {showLevelBomFields && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <InputLabel htmlFor="levelBomId" value={levelBomIdLabel} />
                    <TextInput
                      id="levelBomId"
                      className="mt-1 block w-full bg-gray-100"
                      value={data.levelBomId}
                      disabled
                    />
                    <InputError className="mt-2" message={saveError === mergedErrors.levelBomId ? '' : mergedErrors.levelBomId} />
                  </div>
                  <div>
                    <InputLabel htmlFor="levelBomDesc" value={levelBomDescLabel} />
                    <TextInput
                      id="levelBomDesc"
                      className={`mt-1 block w-full border-gray-300 rounded-md ${isViewMode ? 'bg-gray-100' : ''}`}
                      value={data.levelBomDesc}
                      maxLength="100"
                      onChange={(e) => setData('levelBomDesc', e.target.value)}
                      disabled={isViewMode}
                    />
                    <InputError className="mt-2" message={errors.levelBomDesc} />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="materialId" value={levelIdLabel || `${title} ID`} />
                  <TextInput
                    id="materialId"
                    className="mt-1 block w-full bg-gray-100"
                    value={data.materialId}
                    disabled
                  />
                </div>
                <div>
                  <InputLabel htmlFor="searchDesc" value={searchDescLabel} />
                  <TextInput
                    id="searchDesc"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${isViewMode ? 'bg-gray-100' : ''}`}
                    value={data.searchDesc}
                    maxLength="40"
                    onChange={(e) => setData('searchDesc', e.target.value)}
                    disabled={isViewMode}
                  />
                  <InputError className="mt-2" message={mergedErrors.searchDesc} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="fullDescEn" value={fullDescEnLabel} />
                  <TextInput
                    id="fullDescEn"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${isViewMode ? 'bg-gray-100' : ''}`}
                    value={data.fullDescEn}
                    maxLength="40"
                    onChange={(e) => setData('fullDescEn', e.target.value)}
                    disabled={isViewMode}
                  />
                  <InputError className="mt-2" message={errors.fullDescEn} />
                </div>
                <div>
                  <InputLabel htmlFor="fullDescTh" value={fullDescThLabel} />
                  <TextInput
                    id="fullDescTh"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${isViewMode ? 'bg-gray-100' : ''}`}
                    value={data.fullDescTh}
                    maxLength="40"
                    onChange={(e) => setData('fullDescTh', e.target.value)}
                    disabled={isViewMode}
                  />
                  <InputError className="mt-2" message={errors.fullDescTh} />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="uom" value="UOM" />
                  <select
                    id="uom"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${isViewMode ? 'bg-gray-100' : ''}`}
                    onChange={(e) => setData('uom', e.target.value)}
                    defaultValue={data.uom}
                    disabled={isViewMode}
                  >
                    <option value="">---- Select UOM ----</option>
                    {uoms?.map((o) => {
                      const value = o.value ?? o.code;
                      const label = o.label ?? o.description_uom ?? value;
                      return (
                        <option key={`uom-code-${value}`} value={value}>{`${value} - ${label}`}</option>
                      );
                    })}
                  </select>
                  <InputError className="mt-2" message={errors.uom} />
                </div>
                {data.statusRow ? (
                  <div>
                    <InputLabel htmlFor="statusRow" value="Status" />
                    <TextInput
                      id="statusRow"
                      className="mt-1 block w-full bg-gray-100"
                      value={data.statusRow}
                      disabled
                    />
                  </div>
                ) : null}
              </div>

              {(isViewMode || (showComponentSectionWhenNotView && !isCreateMode)) && (
                <div className="space-y-6">
                  {[
                    {
                      key: 'existing',
                      onAdd: InputData?.existingComponentsAvailability?.ready ? () => goExistingComponent() : undefined,
                      legend: `${title} Components From Existing`,
                      addLabel: 'ADD COMPONENT EXISTING',
                      items: componentRows.filter((item) => item.sourceType === 'matid'),
                      emptyMessage: 'No existing components yet.',
                    },
                    {
                      key: 'new',
                      legend: `${title} New Components`,
                      addLabel: 'ADD COMPONENT NEW',
                      onAdd: goCreateComponent,
                      items: componentRows.filter((item) => item.sourceType !== 'matid'),
                      emptyMessage: 'No new components yet.',
                    },
                  ].map((section) => (
                    <fieldset key={section.key} className="border border-gray-300 rounded-md p-4">
                      <legend className="px-2 text-gray-600">{section.legend}</legend>
                      {isViewMode && (
                        <div className="flex items-center justify-end gap-4 mb-2">
                          {section.key === 'existing' ? <SecondaryButton permission={levelKey === "semiFgLv1" ? "B022" : undefined} type="button" className="text-green-900" onClick={section.onAdd} disabled={!section.onAdd || !createComponentRoute || isSemiFgCompleted}>{section.addLabel}</SecondaryButton> : <SuccessButton permission={levelKey === "semiFgLv1" ? "B025" : undefined} type="button" onClick={section.onAdd} disabled={!section.onAdd || !createComponentRoute || isSemiFgCompleted}>{section.addLabel}</SuccessButton>}
                        </div>
                      )}
                      <div className="bg-white overflow-x-auto shadow-sm sm:rounded-lg">
                        <table className="w-full min-w-[960px] table-fixed text-sm text-left rtl:text-right text-gray-800">
                          <colgroup>{[6, 24, 38, 10, 22].map((width) => <col key={width} style={{ width: `${width}%` }} />)}</colgroup>
                          <thead className="text-xs bg-gray-50">
                            <tr>
                              <th scope="col" className="px-6 py-3">#</th>
                              <th scope="col" className="px-6 py-3">Material ID/Component ID</th>
                              <th scope="col" className="px-6 py-3">Description</th>
                              <th scope="col" className="px-6 py-3">Status</th>
                              <th scope="col" className="px-6 py-3">Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {section.items.length === 0 ? (
                              <tr>
                                <td colSpan="5" className="px-6 py-4 text-gray-500">{section.emptyMessage}</td>
                              </tr>
                            ) : (
                              section.items.map((item, index) => (
                                <tr key={`${title}-component-${item.code}`}>
                                  <th scope="row" className="px-6 py-4">{index + 1}</th>
                                  <td className="px-6 py-4">{item.code}</td>
                                  <td className="break-words px-6 py-4">{item.label}</td>
                                  <td className="px-6 py-4">{item.status}</td>
                                  <td className="px-6 py-4">
                                    {isViewMode ? (
                                      <div className="flex items-center gap-2">
                                        {!isSemiFgCompleted && item.sourceType !== 'matid' && levelKey !== 'semiFgLv1' && (
                                          <PrimaryButton type="button" permission={levelKey === "semiFgLv1" ? "B039" : undefined} onClick={() => goComponentAction('edit', item)}>EDIT</PrimaryButton>
                                        )}
                                        {(isSemiFgCompleted || item.sourceType === 'matid' || levelKey === 'semiFgLv1') && (
                                          <SecondaryButton type="button" permission={levelKey === "semiFgLv1" ? (item.sourceType === "matid" ? "B023" : "B026") : undefined} onClick={() => goComponentAction('view', item)}>VIEW</SecondaryButton>
                                        )}
                                        <DangerButton type="button" permission={levelKey === "semiFgLv1" ? (item.sourceType === "matid" ? "B024" : "B027") : undefined} onClick={() => goComponentAction('delete', item)} disabled={isSemiFgCompleted}>DELETE</DangerButton>
                                      </div>
                                    ) : (
                                      <span className="text-gray-400">View Only</span>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </fieldset>
                  ))}
                </div>
              )}

              <div className="flex flex-col items-stretch justify-center gap-3 md:flex-row md:items-center">
                <SecondaryButton type="button" permission={levelKey === "semiFgLv1" ? "B028" : undefined} onClick={goBack}>
                  {backLabel}
                </SecondaryButton>
                {isViewMode ? (
                  <>
                    <PrimaryButton type="button" permission={levelKey === "semiFgLv1" ? "B029" : undefined} onClick={goToEdit} disabled={isSemiFgCompleted}>Edit</PrimaryButton>
                    {showCompleteButton ? (
                      <SuccessButton type="button" permission={levelKey === "semiFgLv1" ? "B030" : undefined} onClick={openCompleteModal} disabled={isCompleteDisabled}>
                        {completeLabel}
                      </SuccessButton>
                    ) : null}
                  </>
                ) : (
                  <SuccessButton permission={levelKey === "semiFgLv1" ? (isCreateMode ? "B007" : "B029") : levelKey === "semiFgLv2" ? "B005" : undefined} disabled={processing || isGeneratingLevelData}>Save</SuccessButton>
                )}
              </div>
              {saveError ? (
                <p className="text-center text-sm font-semibold text-red-600">
                  {saveError}
                </p>
              ) : null}
            </form>
          </div>
        </div>
      </div>
      <Modal show={confirmingComplete} maxWidth="xl" onClose={closeCompleteModal}>
        <div className="bg-blue-100 border-b border-blue-300 px-6 py-4">
          <h2 className="text-xl font-semibold text-blue-800">{completeLabel}</h2>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-gray-700">ข้อมูลของคุณพร้อมขึ้นระบบ SAP แล้วใช่ไหม</p>
          <InputError message={completeError} />
          <div className="flex items-center justify-center gap-4 border-t pt-4">
            <SecondaryButton type="button" onClick={closeCompleteModal} disabled={isCompleting}>
              CANCEL
            </SecondaryButton>
            <SuccessButton type="button" permission={levelKey === "semiFgLv1" ? "B030" : undefined} onClick={handleComplete} disabled={isCompleting}>
              CONFIRM
            </SuccessButton>
          </div>
        </div>
      </Modal>
      <Modal show={isCompleteLoading} maxWidth="sm" closeable={false}>
        <div className="p-6 text-center space-y-4">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-blue-200 border-t-blue-700" />
          <h2 className="text-xl font-semibold text-gray-900">Processing...</h2>
          <p className="text-gray-600">Please wait while {completeLabel} is being processed.</p>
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
