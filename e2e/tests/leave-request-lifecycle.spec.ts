import { test, expect, type APIRequestContext } from "@playwright/test";

/**
 * Drives the Phase 2 Definition of Done for real: an employee submits a leave
 * request in ESS, an HR admin approves it in Core HR, and the employee's
 * balance in ESS reflects the debit — the same flow verified by hand in the
 * browser during development, now pinned down as a regression test.
 *
 * API-level setup (entity/type/policy/workflow-definition/employee/balance)
 * uses the `request` fixture directly rather than clicking through Core HR
 * for all of it — the UI paths for creating those are already covered by
 * the Core HR/ESS unit-of-work this test exercises; what's novel here is the
 * cross-app submit → approve → balance-updates loop itself.
 */

const API_URL = process.env.API_URL ?? "http://localhost:3000/api/v1";
const CORE_HR_URL = process.env.CORE_HR_URL ?? "http://localhost:3001";
const ESS_URL = process.env.ESS_URL ?? "http://localhost:3002";
const ADMIN_EMAIL = "admin@hcm.local";
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD ?? "ChangeMe123!";

interface Fixture {
  leaveTypeName: string;
  employeeNumber: string;
  employeeEmail: string;
  employeePassword: string;
  approverEmail: string;
  approverPassword: string;
}

async function setupFixture(api: APIRequestContext): Promise<Fixture> {
  const loginRes = await api.post(`${API_URL}/auth/login`, {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect(loginRes.ok(), `admin login failed: ${await loginRes.text()}`).toBeTruthy();
  const { accessToken } = await loginRes.json();
  const headers = { Authorization: `Bearer ${accessToken}` };

  const entities = await (await api.get(`${API_URL}/org/legal-entities`, { headers })).json();
  const entity = entities.find((e: { code: string }) => e.code === "DEV");
  expect(entity, "seeded DEV entity not found — did prisma/seed.ts run before this test?").toBeTruthy();

  const roles = await (await api.get(`${API_URL}/rbac/roles`, { headers })).json();
  const hrAdminRole = roles.find((r: { key: string }) => r.key === "hr-admin");

  const suffix = Date.now();
  const leaveTypeName = `E2E Annual Leave ${suffix}`;
  const leaveTypeRes = await api.post(`${API_URL}/leave/types`, {
    headers,
    data: { entityId: entity.id, code: `E2E-${suffix}`, name: leaveTypeName },
  });
  expect(leaveTypeRes.ok(), `leave type creation failed: ${await leaveTypeRes.text()}`).toBeTruthy();
  const leaveType = await leaveTypeRes.json();

  await api.post(`${API_URL}/leave/policies`, {
    headers,
    data: { entityId: entity.id, leaveTypeId: leaveType.id, annualEntitlementDays: 10 },
  });

  // A LEAVE workflow definition is unique per entity — one may already exist
  // from an earlier run against this database. Either way, an active
  // ROLE(hr-admin) approval chain is what this test needs; a failed create
  // here just means one is already in place.
  await api.post(`${API_URL}/workflow/definitions`, {
    headers,
    data: {
      entityId: entity.id,
      requestType: "LEAVE",
      name: `E2E Leave Approval ${suffix}`,
      steps: [{ stepOrder: 1, approverType: "ROLE", roleId: hrAdminRole.id }],
    },
  });

  const employeeNumber = `E2E-${suffix}`;
  const employeeEmail = `e2e.${suffix}@hcm.local`;
  const empRes = await api.post(`${API_URL}/employees`, {
    headers,
    data: {
      entityId: entity.id,
      employeeNumber,
      firstName: "E2E",
      lastName: "Tester",
      loginEmail: employeeEmail,
      hireDate: "2026-01-01",
    },
  });
  expect(empRes.ok(), `employee creation failed: ${await empRes.text()}`).toBeTruthy();
  const { employee, tempPassword } = await empRes.json();

  const balanceRes = await api.post(`${API_URL}/leave/balances`, {
    headers,
    data: {
      entityId: entity.id,
      employeeId: employee.id,
      leaveTypeId: leaveType.id,
      year: new Date().getFullYear(),
      openingDays: 10,
    },
  });
  expect(balanceRes.ok(), `balance creation failed: ${await balanceRes.text()}`).toBeTruthy();

  // The seeded admin@hcm.local has no linked Employee record (it's a bootstrap
  // account, not a real staff member — see the blueprint's Phase 1 notes), so it
  // can never resolve as a workflow approver. This test needs a real employee
  // holding hr-admin to actually approve anything, so it creates its own rather
  // than depending on admin or on incidental data from manual testing.
  const approverEmail = `e2e.approver.${suffix}@hcm.local`;
  const approverRes = await api.post(`${API_URL}/employees`, {
    headers,
    data: {
      entityId: entity.id,
      employeeNumber: `E2E-APPROVER-${suffix}`,
      firstName: "E2E",
      lastName: "Approver",
      loginEmail: approverEmail,
      hireDate: "2026-01-01",
    },
  });
  expect(approverRes.ok(), `approver employee creation failed: ${await approverRes.text()}`).toBeTruthy();
  const { tempPassword: approverPassword } = await approverRes.json();

  const approverLogin = await api.post(`${API_URL}/auth/login`, {
    data: { email: approverEmail, password: approverPassword },
  });
  const { user: approverUser } = await approverLogin.json();

  const grantRes = await api.post(`${API_URL}/rbac/role-assignments`, {
    headers,
    data: { userId: approverUser.id, roleId: hrAdminRole.id, entityId: entity.id },
  });
  expect(grantRes.ok(), `hr-admin grant to approver failed: ${await grantRes.text()}`).toBeTruthy();

  return {
    leaveTypeName,
    employeeNumber,
    employeeEmail,
    employeePassword: tempPassword,
    approverEmail,
    approverPassword,
  };
}

test("employee submits a leave request in ESS and an HR admin approves it in Core HR", async ({ page, request }) => {
  const fixture = await setupFixture(request);

  // --- ESS: sign in as the new employee and submit a leave request ---
  await page.goto(`${ESS_URL}/login`);
  await page.locator('input[type="email"]').fill(fixture.employeeEmail);
  await page.locator('input[type="password"]').fill(fixture.employeePassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(`${ESS_URL}/profile`);

  await page.goto(`${ESS_URL}/leave`);
  await page.getByRole("combobox").selectOption({ label: fixture.leaveTypeName });
  const dateInputs = page.locator('input[type="date"]');
  await dateInputs.nth(0).fill("2026-09-14");
  await dateInputs.nth(1).fill("2026-09-15"); // inclusive 2-day request
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByText("now awaiting approval")).toBeVisible();

  // --- Core HR: sign in as the dedicated hr-admin employee and approve it ---
  await page.goto(`${CORE_HR_URL}/login`);
  await page.locator('input[type="email"]').fill(fixture.approverEmail);
  await page.locator('input[type="password"]').fill(fixture.approverPassword);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(`${CORE_HR_URL}/entities`);

  await page.goto(`${CORE_HR_URL}/approvals`);
  const requestRow = page.locator("div.flex.items-center.justify-between", {
    hasText: fixture.employeeNumber,
  });
  await expect(requestRow).toBeVisible();
  await requestRow.getByRole("button", { name: "Approve" }).click();
  await expect(requestRow).not.toBeVisible();

  // --- Back in ESS: the balance should now reflect the 2-day debit ---
  await page.goto(`${ESS_URL}/leave`);
  await expect(page.getByText("8.0 / 10 days left")).toBeVisible();
});
