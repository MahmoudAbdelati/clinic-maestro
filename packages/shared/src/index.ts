// Public API of @clinic/shared. Apps import only what is exported here.
export {
  egyptianMobileSchema,
  INVALID_EGYPTIAN_MOBILE,
  type EgyptianMobile,
} from "./egyptian-mobile.js";
export {
  FIXED_ROLES,
  PERMISSIONS,
  permissionSchema,
  type FixedRoleName,
  type Permission,
} from "./permissions.js";
