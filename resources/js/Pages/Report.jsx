import InputError from '@/Components/InputError';
import GtinCodeButton from '@/Components/GtinCodeButton';
import InputLabel from '@/Components/InputLabel';
import Modal from '@/Components/Modal';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';

export default function Report({ auth, InputData, gtins = [], search = '', p_error = null, flash = {} }) {
    const reportError = p_error || flash?.error || '';
    const [confirmingActive, setConfirmingActive] = useState(false);
    const [gtinList, setGtinList] = useState([]);
    const { data, setData: setData2, patch: patch2, errors, processing: processing2 } = useForm({
        search: InputData?.search ?? search ?? '',
    });
    const { setData, patch, processing } = useForm({
        gtin: '',
        search: InputData?.search ?? search ?? '',
    });

    const confirmActiveGtin = gtin => {
        setData('gtin', gtin);
        setConfirmingActive(true);
    };

    const closeModal = () => {
        setConfirmingActive(false);
    };

    const setActive = (e) => {
        e.preventDefault();

        patch(route('report.confirm'), {
            onSuccess: () => closeModal()
        });
    };

    const submit = (e) => {
        e.preventDefault();

        patch2(route('request.report'));
    };

    const trigger = value => {
      setData2('search', value);
    };

    useEffect(() => {
      setGtinList(gtins);
    }, [gtins]);

    return (
        <AuthenticatedLayout
            user={auth.user}
            showDatabaseErrorModal={false}
            header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">GTIN_Confirm/Report</h2>}
        >
            <Head title="GTIN_Confirm/Report" />

            <div className="pt-12 pb-4">
              <div className="max-w-7xl mx-auto sm:px-6 lg:px-8 space-y-6">
                <div className="p-4 sm:p-8 bg-white shadow sm:rounded-lg">
                  <form onSubmit={submit} className="space-y-6">
                    <div className="grid grid-cols-1">
                      <div>
                          <InputLabel htmlFor="search" value="Material ID" />

                          <TextInput
                              id="search"
                              className="mt-1 block w-full"
                              value={data.search}
                              onChange={(e) => trigger(e.target.value)}
                              isFocused
                          />

                          <InputError className="mt-2" message={errors.search} />
                      </div>
                    </div>
                    <div className="flex items-center justify-center gap-4">
                        <PrimaryButton disabled={processing2}>Search</PrimaryButton>
                    </div>
                  </form>
                </div>
              </div>
            </div>
            <div className="pb-12">
              <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-start justify-between gap-4 mb-2">
                    {reportError && (
                        <div role="alert" className="min-w-0 flex-1 whitespace-pre-wrap break-words rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                            {reportError}
                        </div>
                    )}
                    <div className="ml-auto">
                        <PrimaryButton onClick={() => window.open(route('export'))}>Download</PrimaryButton>
                    </div>
                </div>
                <div className="bg-white overflow-hidden shadow-sm sm:rounded-lg">
                  <table className="w-full text-sm text-left rtl:text-right text-gray-800">
                    <thead className="text-xs bg-gray-50">
                        <tr>
                            <th scope="col" className="px-6 py-3">
                                #
                            </th>
                            <th scope="col" className="px-6 py-3">
                                Material ID
                            </th>
                            <th scope="col" className="px-6 py-3">
                                Trading Unit
                            </th>
                            <th scope="col" className="px-6 py-3">
                                Global Trade item number
                            </th>
                            <th scope="col" className="px-6 py-3">
                                Last User Update
                            </th>
                            <th scope="col" className="px-6 py-3">
                                Last Update
                            </th>
                            <th scope="col" className="px-6 py-3">
                                Action
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                      {gtinList.map((o, index) => (
                        <tr key={`report-gtin-${o.global_trade_item_number}`} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            <th scope="row" className="px-6 py-4">
                                {index + 1}
                            </th>
                            <th scope="row" className="px-6 py-4">
                                {o.material_id}
                            </th>
                            <td className="px-6 py-4">
                                {o.trading_unit}
                            </td>
                            <td className="px-6 py-4">
                                <GtinCodeButton value={o.global_trade_item_number}>
                                    {o.global_trade_item_number}
                                </GtinCodeButton>
                            </td>
                            <td className="px-6 py-4">
                                {o.user_last_update}
                            </td>
                            <td className="px-6 py-4">
                                {o.last_update}
                            </td>
                            <td className="px-6 py-4">
                                {o.status_gtin?.toLowerCase() === 'reserve' && o.user_last_update === auth.user.user_login ? (
                                    <a href="#" className="font-medium text-blue-600 hover:underline" onClick={() => confirmActiveGtin(o.global_trade_item_number)}>{o.status_gtin}</a>
                                ) : (
                                    o.status_gtin
                                )}
                            </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <Modal show={confirmingActive} onClose={closeModal}>
                <form onSubmit={setActive} className="p-6">
                    <h2 className="text-lg font-medium text-gray-900">
                        Are you sure you want to Active GTIN?
                    </h2>

                    <p className="mt-1 text-sm text-gray-600">
                        &nbsp;
                    </p>

                    <div className="mt-6 flex justify-end">
                        <SecondaryButton onClick={closeModal}>Cancel</SecondaryButton>

                        <PrimaryButton className="ml-3" disabled={processing}>
                            Confirm
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>
        </AuthenticatedLayout>
    );
}
