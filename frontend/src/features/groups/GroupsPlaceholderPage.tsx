import { Users } from 'lucide-react';
import { AlertBanner } from '../../components/AlertBanner';
import { Card, CardHeader } from '../../components/Card';

const PLANNED_BACKEND_ENDPOINTS = [
  {
    area: 'Groups & membership',
    endpoints:
      'POST /groups/, GET /groups/, GET /groups/{group_id}, POST /groups/{group_id}/members, DELETE /groups/{group_id}/members/{user_id}',
    purpose: 'Create shared groups, invite or add members, and verify membership.',
  },
  {
    area: 'Shared expenses & splits',
    endpoints:
      'POST /groups/{group_id}/expenses, GET /groups/{group_id}/expenses, PATCH / DELETE',
    purpose:
      'Record who paid and store per-participant shares (equal, exact, or percentage).',
  },
  {
    area: 'Balances & settlements',
    endpoints:
      'GET /groups/{group_id}/balances, POST /groups/{group_id}/settlements',
    purpose:
      'Compute net pairwise/simplified balances and record payments that settle debts.',
  },
];

export function GroupsPlaceholderPage() {
  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Groups &amp; Splits</h1>
          <p className="page-subtitle">
            Shared group expenses and Splitwise-style settlements.
          </p>
        </div>
        <span className="badge badge-warning">Coming soon</span>
      </div>

      <AlertBanner variant="info" title="Groups and splits: coming soon">
        This section is intentionally read-only. The current FastAPI backend does not
        yet implement groups, membership, shared expenses, participant shares,
        balances, or settlements (`splits.py` is currently empty), so no fake group data
        or simulated API calls are shown here.
      </AlertBanner>

      <Card>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div className="state-icon" aria-hidden="true">
            <Users size={22} />
          </div>
          <div>
            <h2 className="card-title">Required backend APIs</h2>
            <p className="card-description">
              Once these endpoints are added to the backend, this view can be wired
              directly to real group data.
            </p>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <caption className="sr-only">
              Backend APIs required for Groups and Splits
            </caption>
            <thead>
              <tr>
                <th scope="col">Capability</th>
                <th scope="col">Proposed endpoints</th>
                <th scope="col">Responsibility</th>
              </tr>
            </thead>
            <tbody>
              {PLANNED_BACKEND_ENDPOINTS.map((row) => (
                <tr key={row.area}>
                  <td style={{ fontWeight: 600 }}>{row.area}</td>
                  <td>
                    <code>{row.endpoints}</code>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{row.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Current personal finance features ready today"
          description="All personal tracking flows are connected to the live FastAPI API."
        />
        <p style={{ color: 'var(--text-secondary)' }}>
          You can already manage your monthly budget, log and filter personal
          expenses, automate recurring monthly bills, view category &amp; payment-method
          analytics, and export CSV reports.
        </p>
      </Card>
    </>
  );
}
