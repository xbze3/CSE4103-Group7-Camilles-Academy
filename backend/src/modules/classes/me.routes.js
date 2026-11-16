import { Router } from 'express';
import { authorize } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './class.controller.js';
import { myClassesQuery } from './class.schemas.js';

/** "My" views for the signed-in user. Other components add their own /me/... routes. */
export const meRouter = Router();

meRouter.get('/classes', authorize('me:classes'), validate({ query: myClassesQuery }), controller.myClasses);
