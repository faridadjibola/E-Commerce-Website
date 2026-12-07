import type { NextPage } from 'next'
import { useSession } from 'next-auth/react'
import { ChangeEvent, useCallback, useEffect, useRef, useState } from 'react'
import AdminLayout from '../../components/admin/AdminLayout'
import { AdminErrorBanner, AdminLoadingState } from '../../components/admin/AdminUi'
import {
  adminApi,
  AdminDeliveryFeeState,
  AdminDeliveryZone,
  formatNairaFromKobo,
  koboToNairaInput,
  nairaInputToKobo,
} from '../../lib/adminApi'

function parseFeeKobo(value: string): number {
  const trimmed = value.trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed)) {
    throw new Error('Enter a non-negative fee with no more than two decimal places.')
  }
  return nairaInputToKobo(trimmed)
}

const AdminDeliveryFeesPage: NextPage = () => {
  const { data: session } = useSession()
  const backendToken = (session as any)?.backendToken as string | undefined
  const [states, setStates] = useState<AdminDeliveryFeeState[]>([])
  const [zones, setZones] = useState<AdminDeliveryZone[]>([])
  const [stateDrafts, setStateDrafts] = useState<Record<string, string>>({})
  const [savingStates, setSavingStates] = useState<Record<string, boolean>>({})
  const [selectedZoneId, setSelectedZoneId] = useState('')
  const selectedZoneIdRef = useRef('')
  const [zoneDraft, setZoneDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingZone, setSavingZone] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadFees = useCallback(async (showLoading = true, preserveDrafts = false) => {
    if (!backendToken) return
    if (showLoading) setLoading(true)
    setError('')
    try {
      const result = await adminApi.getDeliveryFees(backendToken)
      setStates(result.states)
      setZones(result.zones)
      setStateDrafts((current) => {
        const freshDrafts = Object.fromEntries(
          result.states.map((item) => [item.state, koboToNairaInput(item.feeKobo)])
        )
        return preserveDrafts ? { ...freshDrafts, ...current } : freshDrafts
      })
      const selectedZone =
        result.zones.find((zone) => zone.id === selectedZoneIdRef.current) || result.zones[0]
      const nextZoneId = selectedZone?.id || ''
      selectedZoneIdRef.current = nextZoneId
      setSelectedZoneId(nextZoneId)
      setZoneDraft(selectedZone ? koboToNairaInput(selectedZone.feeKobo) : '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load delivery fees.')
    } finally {
      if (showLoading) setLoading(false)
    }
  }, [backendToken])

  useEffect(() => {
    loadFees()
  }, [loadFees])

  function handleStateDraftChange(state: string, event: ChangeEvent<HTMLInputElement>) {
    setStateDrafts((current) => ({ ...current, [state]: event.target.value }))
  }

  async function saveStateFee(state: string) {
    if (!backendToken) return
    setError('')
    setNotice('')
    let feeKobo: number
    try {
      feeKobo = parseFeeKobo(stateDrafts[state] ?? '')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid delivery fee.')
      return
    }

    setSavingStates((current) => ({ ...current, [state]: true }))
    try {
      await adminApi.updateDeliveryFee(state, feeKobo, backendToken)
      setNotice(`${state} delivery fee saved.`)
      await loadFees(false, true)
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to save the ${state} delivery fee.`)
    } finally {
      setSavingStates((current) => ({ ...current, [state]: false }))
    }
  }

  async function saveZoneFee() {
    if (!backendToken || !selectedZoneId) return
    setError('')
    setNotice('')
    let feeKobo: number
    try {
      feeKobo = parseFeeKobo(zoneDraft)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid delivery fee.')
      return
    }

    setSavingZone(true)
    try {
      await adminApi.updateDeliveryZoneFee(selectedZoneId, feeKobo, backendToken)
      setNotice('Delivery zone fee saved.')
      await loadFees(false, true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save the delivery zone fee.')
    } finally {
      setSavingZone(false)
    }
  }

  function selectZone(zoneId: string) {
    selectedZoneIdRef.current = zoneId
    setSelectedZoneId(zoneId)
    const zone = zones.find((item) => item.id === zoneId)
    setZoneDraft(zone ? koboToNairaInput(zone.feeKobo) : '')
  }

  const selectedZone = zones.find((zone) => zone.id === selectedZoneId)

  return (
    <AdminLayout title="Delivery fees" subtitle="Store settings">
      <AdminErrorBanner message={error} />
      {notice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </p>
      )}

      {loading ? (
        <AdminLoadingState label="Loading delivery fees..." />
      ) : (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-4">
              <h2 className="text-lg font-semibold text-gray-900">State delivery fees</h2>
              <p className="mt-1 text-sm text-gray-600">
                Set the fee for an individual state. Values are entered in naira and saved in kobo.
              </p>
            </div>
            {states.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-gray-500">No state delivery fees were returned.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-left text-sm text-gray-700">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">State</th>
                      <th className="px-5 py-3 font-medium">Current fee</th>
                      <th className="px-5 py-3 font-medium">Fee (₦)</th>
                      <th className="px-5 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {states.map((item) => {
                      const draft = stateDrafts[item.state] ?? ''
                      const unchanged =
                        /^\d+(?:\.\d{1,2})?$/.test(draft) &&
                        nairaInputToKobo(draft) === item.feeKobo
                      const saving = Boolean(savingStates[item.state])
                      return (
                        <tr key={item.state}>
                          <th scope="row" className="whitespace-nowrap px-5 py-3 font-medium text-gray-900">
                            {item.state}
                          </th>
                          <td className="whitespace-nowrap px-5 py-3">{formatNairaFromKobo(item.feeKobo)}</td>
                          <td className="px-5 py-3">
                            <label className="sr-only" htmlFor={`fee-${item.state}`}>Fee for {item.state} in naira</label>
                            <input
                              id={`fee-${item.state}`}
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              value={draft}
                              onChange={(event) => handleStateDraftChange(item.state, event)}
                              className="w-36 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 outline-none focus:border-gray-400 focus:bg-white"
                            />
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right">
                            <button
                              type="button"
                              disabled={saving || unchanged}
                              onClick={() => saveStateFee(item.state)}
                              className="rounded-lg bg-black px-3 py-2 text-xs font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {saving ? 'Saving...' : 'Save'}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-semibold text-gray-900">Update a delivery zone</h2>
            <p className="mt-1 text-sm text-gray-600">
              Apply one fee to every state in a zone. The backend updates the zone membership.
            </p>
            {zones.length === 0 ? (
              <p className="mt-4 text-sm text-gray-500">No delivery zones were returned.</p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                <div>
                  <label htmlFor="delivery-zone" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Delivery zone
                  </label>
                  <select
                    id="delivery-zone"
                    value={selectedZoneId}
                    onChange={(event) => selectZone(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-gray-400 focus:bg-white"
                  >
                    {zones.map((zone) => (
                      <option key={zone.id} value={zone.id}>{zone.name || zone.label || zone.id}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="zone-fee" className="mb-1.5 block text-sm font-medium text-gray-700">
                    Fee (₦)
                  </label>
                  <input
                    id="zone-fee"
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={zoneDraft}
                    onChange={(event) => setZoneDraft(event.target.value)}
                    className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-gray-400 focus:bg-white sm:w-40"
                  />
                </div>
                <button
                  type="button"
                  disabled={!selectedZone || savingZone}
                  onClick={saveZoneFee}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-black px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingZone ? 'Saving...' : 'Save zone fee'}
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </AdminLayout>
  )
}

export default AdminDeliveryFeesPage
