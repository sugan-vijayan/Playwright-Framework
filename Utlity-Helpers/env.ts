export default class ENVs {
  public static readonly BASE_URL: string      =  process.env.BASE_URL!;
  public static readonly LOGIN_URL: string     =  process.env.LOGIN_URL!;
  public static readonly DASHBOARD_URL: string =  process.env.DASHBOARD_URL!;
}



/* 
! is TypeScript’s non-null assertion.
 It tells TypeScript to treat the value as present; 
 it does not check it at runtime.
 */