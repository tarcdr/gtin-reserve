import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, usePage, router } from '@inertiajs/react';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import { useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import TextInput from '@/Components/TextInput';
import SecondaryButton from '@/Components/SecondaryButton';
import { getAxiosErrorMessage, getFirstErrorMessage, getResponseErrorMessage } from '@/Utils/apiError';

export default function ProductNew({ auth, InputData, brands = [], mattypes = [], sites = [], masterUom = [] }) {
  const { overviewFlow } = usePage().props;
  const [showSite, setShowSite] = useState(false);
  const [showBomId, setShowBomId] = useState(false);
  const [subMattypeOptions, setSubMattypeOptions] = useState([]);
  const [step, setStep] = useState(1);
  const [isGeneratingMaterialId, setIsGeneratingMaterialId] = useState(false);
  const [isGeneratingBomId, setIsGeneratingBomId] = useState(false);
  const [isBomIdReady, setIsBomIdReady] = useState(false);
  const pageId = `${Math.min(Math.max(step, 1), 3)}N`;
  const { data, setData, patch, errors, processing, setError, clearErrors } = useForm({
    overviewToken: overviewFlow?.token || '',
    brand: '',
    mattype: InputData?.mattype ?? '',
    subMattype: '',
    finishGoods: '',
    site: '',
    materialId: '',
    bomId: '',
    bomDesc: '',
    searchDesc: '',
    fullDescEn: '',
    fullDescTh: '',
    uom: '',
  });
  const saveError = step >= 3 ? errors.materialId : '';

  const getFinishGoodsValue = (mattype, subMattype) => {
    if (!mattype || subMattype === '') {
      return '';
    }

    return mattype === '1' && subMattype === '0'
      ? 'New Product'
      : 'Non New Product';
  };

  const resetGeneratedFields = () => {
    setData('finishGoods', '');
    setData('site', '');
    setData('materialId', '');
    setData('bomId', '');
    setData('bomDesc', '');
    setData('searchDesc', '');
    setData('fullDescEn', '');
    setData('fullDescTh', '');
    setData('uom', '');
    setIsBomIdReady(false);
  };

  const resetBrandMattype = () => {
    setData('brand', '');
    setData('mattype', '');
    setData('subMattype', '');
    setSubMattypeOptions([]);
    resetGeneratedFields();
    clearErrors();
    setStep(1);
  };

  const resetSubMattype = () => {
    resetGeneratedFields();
    clearErrors();
    setStep(2);
  };

  const handleMattypeChange = (nextMattype) => {
    setData('mattype', nextMattype);
    setData('subMattype', '');
    setSubMattypeOptions([]);
    clearErrors('mattype', 'subMattype');
  };

  const requiresSiteSubmit = data.mattype === '1';

  const submitSiteId = async (siteValue = data.site) => {
    if (!siteValue) {
      setError('site', 'The Site field is required.');
      return;
    }
    if (!data.materialId) {
      setError('materialId', 'Unable to generate Suggest Material ID.');
      return;
    }

    clearErrors('site', 'bomId');
    setIsGeneratingBomId(true);

    try {
      const response = await fetch(route('product.generate-bom-id', {
        suggestId: data.materialId,
        site: siteValue,
      }), {
        headers: {
          Accept: 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error(await getResponseErrorMessage(response, 'Unable to generate BOM ID.'));
      }

      const payload = await response.json();
      const payloadError = getFirstErrorMessage(payload, '');
      if (payloadError) {
        throw new Error(payloadError);
      }

      const nextBomId = (payload?.bomId || '').trim();

      if (!nextBomId) {
        throw new Error('Empty BOM ID.');
      }

      setData('bomId', nextBomId);
      setIsBomIdReady(true);
      clearErrors('site', 'bomId', 'bomDesc');
    } catch (error) {
      const message = getAxiosErrorMessage(error, 'Unable to generate BOM ID.');
      setData('bomId', '');
      setIsBomIdReady(false);
      if (message === 'ERR-005') {
        setError('site', 'Unable to generate BOM ID for the selected site.');
      } else {
        setError('bomId', message || 'Unable to generate BOM ID.');
      }
    } finally {
      setIsGeneratingBomId(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();

    if (step === 1) {
      let hasError = false;

      if (!data.brand) {
        setError('brand', 'The Brand field is required.');
        hasError = true;
      }

      if (!data.mattype) {
        setError('mattype', 'The Mattype field is required.');
        hasError = true;
      }

      if (hasError) {
        return;
      }

      clearErrors('brand', 'mattype');
      try {
        const response = await fetch(route('product.sub-mattypes', { mattype: data.mattype }), {
          headers: {
            Accept: 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error('Unable to load Sub Mattype options.');
        }

        const payload = await response.json();
        setSubMattypeOptions(payload?.subMattypes || []);
      } catch (error) {
        setError('subMattype', 'Unable to load Sub Mattype options.');
        return;
      }

      setStep(2);
      return;
    }

    if (step === 2) {
      if (!data.subMattype) {
        setError('subMattype', 'The Sub Mattype field is required.');
        return;
      }

      clearErrors('subMattype', 'materialId');
      setIsGeneratingMaterialId(true);

      try {
        const response = await fetch(route('product.generate-material-id', {
          brand: data.brand,
          mattype: data.mattype,
          subMattype: data.subMattype,
        }), {
          headers: {
            Accept: 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error(await getResponseErrorMessage(response, 'Unable to generate Suggest Material ID.'));
        }

        const payload = await response.json();
        const payloadError = getFirstErrorMessage(payload, '');
        if (payloadError) {
          throw new Error(payloadError);
        }

        const nextMaterialId = (payload?.materialId || '').trim();
        if (!nextMaterialId) {
          throw new Error('Empty Suggest Material ID.');
        }

        setData('materialId', nextMaterialId);
        setData('bomId', '');
        setData('bomDesc', '');
        setIsBomIdReady(false);
        setStep(3);
      } catch (error) {
        const message = getAxiosErrorMessage(error, 'Unable to generate Suggest Material ID.');
        setData('materialId', '');
        setData('bomId', '');
        setData('bomDesc', '');
        setIsBomIdReady(false);
        setError('materialId', message || 'Unable to generate Suggest Material ID.');
      } finally {
        setIsGeneratingMaterialId(false);
      }

      return;
    }

    patch(route('product.create'));
  };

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
  }, [data.mattype, mattypes]);

  useEffect(() => {
    const nextFinishGoods = getFinishGoodsValue(data.mattype, data.subMattype);
    if (data.finishGoods !== nextFinishGoods) {
      setData('finishGoods', nextFinishGoods);
    }
  }, [data.mattype, data.subMattype, data.finishGoods]);

  return (
    <AuthenticatedLayout
      user={auth.user}
      header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">FG Material - Create New Product</h2>}
      pageIdentity={{ pageId }}
    >
      <Head title="FG Material - Create New Product" />

      <div className="py-12">
        <div className="max-w-7xl mx-auto sm:px-6 lg:px-8 space-y-6">
          <div className="p-4 sm:p-8 bg-white shadow sm:rounded-lg">
            <form onSubmit={submit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <InputLabel htmlFor="brand" value="Brand" />
                  <select
                    id="brand"
                    className={`mt-1 block w-full border-gray-300 rounded-md ${step >= 2 ? 'bg-gray-100' : ''}`}
                    onChange={(e) => setData('brand', e.target.value)}
                    value={data.brand}
                    disabled={step >= 2}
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
                    className={`mt-1 block w-full border-gray-300 rounded-md ${step >= 2 ? 'bg-gray-100' : ''}`}
                    onChange={(e) => handleMattypeChange(e.target.value)}
                    value={data.mattype}
                    disabled={step >= 2}
                  >
                    <option value="">---- Select Mattype ----</option>
                    {mattypes?.map(o => (
                      <option key={`mattype-code-${o.code}`} value={o.code}>{o.label}</option>
                    ))}
                  </select>

                  <InputError className="mt-2" message={errors.mattype} />
                </div>
              </div>

              {step >= 2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div>
                    <InputLabel htmlFor="subMattype" value="Sub Mattype" />
                    <select
                      id="subMattype"
                      className={`mt-1 block w-full border-gray-300 rounded-md ${step >= 3 ? 'bg-gray-100' : ''}`}
                      onChange={(e) => setData('subMattype', e.target.value)}
                      value={data.subMattype}
                      disabled={step >= 3}
                    >
                      <option value="">---- Select Sub Mattype ----</option>
                      {subMattypeOptions.map(option => (
                        <option key={`subMattype-code-${option.code}`} value={option.code}>{option.label}</option>
                      ))}
                    </select>

                    <InputError className="mt-2" message={errors.subMattype} />
                    <InputError className="mt-2" message={step < 3 ? errors.materialId : ''} />
                  </div>
                </div>
              )}

              {step >= 3 && (
                <>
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
                          className="mt-1 block w-full border-gray-300 rounded-md"
                          onChange={(e) => {
                            const nextSite = e.target.value;
                            setData('site', nextSite);
                            if (requiresSiteSubmit) {
                              setData('bomId', '');
                              setData('bomDesc', '');
                              setIsBomIdReady(false);
                              clearErrors('site', 'bomId', 'bomDesc');
                              if (nextSite && data.materialId) {
                                submitSiteId(nextSite);
                              }
                            }
                          }}
                          value={data.site}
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
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <InputLabel htmlFor="materialId" value="Suggest Material ID" />

                      <TextInput
                        id="materialId"
                        className="mt-1 block w-full bg-gray-100"
                        value={data.materialId}
                        disabled
                      />
                    </div>
                    {showBomId && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div>
                          <InputLabel htmlFor="bomId" value="BOM ID For FG" />

                          <TextInput
                            id="bomId"
                            className="mt-1 block w-full bg-gray-100"
                            value={data.bomId}
                            disabled
                          />
                        </div>
                        <div>
                          <InputLabel htmlFor="bomDesc" value="Description of BOM ID" />

                          <TextInput
                            id="bomDesc"
                            className={`mt-1 block w-full ${isBomIdReady ? 'border-gray-300 rounded-md' : 'bg-gray-100'}`}
                            value={data.bomDesc}
                            onChange={(e) => setData('bomDesc', e.target.value)}
                            disabled={!isBomIdReady}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <InputError className="mt-2" message={errors.bomId} />
                  <InputError className="mt-2" message={errors.bomDesc} />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <InputLabel htmlFor="searchDesc" value="Search Description" />

                      <TextInput
                        id="searchDesc"
                        className={`mt-1 block w-full ${isBomIdReady ? 'border-gray-300 rounded-md' : 'bg-gray-100'}`}
                        value={data.searchDesc}
                        disabled={!isBomIdReady}
                        maxLength="40"
                        onChange={(e) => setData('searchDesc', e.target.value)}
                      />

                      <InputError className="mt-2" message={errors.searchDesc} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <InputLabel htmlFor="fullDescEn" value="Full Description (EN)" />

                      <TextInput
                        id="fullDescEn"
                        className={`mt-1 block w-full ${isBomIdReady ? 'border-gray-300 rounded-md' : 'bg-gray-100'}`}
                        value={data.fullDescEn}
                        disabled={!isBomIdReady}
                        maxLength="40"
                        onChange={(e) => setData('fullDescEn', e.target.value)}
                      />

                      <InputError className="mt-2" message={errors.fullDescEn} />
                    </div>
                    <div>
                      <InputLabel htmlFor="fullDescTh" value="Full Description (TH)" />

                      <TextInput
                        id="fullDescTh"
                        className={`mt-1 block w-full ${isBomIdReady ? 'border-gray-300 rounded-md' : 'bg-gray-100'}`}
                        value={data.fullDescTh}
                        disabled={!isBomIdReady}
                        maxLength="40"
                        onChange={(e) => setData('fullDescTh', e.target.value)}
                      />

                      <InputError className="mt-2" message={errors.fullDescTh} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <InputLabel htmlFor="uom" value="UOM" />
                      <select
                        id="uom"
                        className={`mt-1 block w-full ${isBomIdReady ? 'border-gray-300 rounded-md' : 'border-gray-300 rounded-md bg-gray-100'}`}
                        onChange={(e) => setData('uom', e.target.value)}
                        value={data.uom}
                        disabled={!isBomIdReady}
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
                </>
              )}

              <div className="flex flex-col items-stretch justify-center gap-3 md:flex-row md:items-center">
                {step >= 2 && (
                  <SecondaryButton type="button" onClick={resetBrandMattype}>
                    Change Brand / Mattype
                  </SecondaryButton>
                )}
                {step >= 3 && (
                  <SecondaryButton type="button" onClick={resetSubMattype}>
                    Change Sub Mattype
                  </SecondaryButton>
                )}
                <SecondaryButton type="button" onClick={() => overviewFlow?.returnUrl ? router.get(overviewFlow.returnUrl) : window.history.back()}>
                  Back
                </SecondaryButton>
                <PrimaryButton permission={step === 3 ? "B001" : undefined} disabled={processing || ((isGeneratingMaterialId || isGeneratingBomId) || (step === 3 && !isBomIdReady))}>
                  {step === 1 ? 'Submit' : step === 2 ? 'Generate Suggest Material ID' : 'Save FG'}
                </PrimaryButton>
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
    </AuthenticatedLayout>
  );
}
