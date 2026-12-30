import type { APIRequestContext, APIResponse } from "@playwright/test";
import ENVs from "../Utlity-Helpers/env";

const LEAVE_REQUESTS_PATH = "/web/index.php/api/v2/leave/leave-requests";

/*
 * Leave API
 *
 * What it is:   the API version of a page object. It keeps the leave address and request in one place.
 * What it does: only sends the request. The checks (status, fields, record count) belong in the spec.
 * Used by:      tests/api-leave.spec.ts. That file is empty for now, so nothing uses this class yet.
 * Login:        uses the saved Admin session, so the spec must run in the chromium-authenticated project.
 *
 * Example:
 *   const response = await new LeaveApi(request).getMyLeaveRequests();
 *   expect(response.status()).toBe(200);
 *
 * Answer: { data: [leave records], meta: { empNumber, total }, rels: [] }
 */
export class LeaveApi {
  constructor(private readonly request: APIRequestContext) {}

  /*
   * Gets the leave records of the logged-in user.
   * Dates are optional, as yyyy-mm-dd. Only the first 50 records are returned; meta.total has the full number.
   */
  async getMyLeaveRequests(dates: { fromDate?: string; toDate?: string } = {}): Promise<APIResponse> {
    return this.request.get(new URL(LEAVE_REQUESTS_PATH, ENVs.BASE_URL).toString(), {
      params: { limit: 50, offset: 0, includeEmployees: "onlyCurrent", ...dates },
    });
  }
}
