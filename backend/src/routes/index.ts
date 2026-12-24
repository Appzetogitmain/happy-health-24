import { Router } from 'express';
import healthRoutes from './health.routes.js';
import platformRoutes from './platform.routes.js';

const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/platform', platformRoutes);

export default apiRouter;
