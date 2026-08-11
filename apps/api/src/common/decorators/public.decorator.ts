import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Marks a route as not requiring a JWT — only /auth/login should use this. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
