import { reportRouteChange, startMonitoring } from '@/lib/monitoring';

startMonitoring();

export const onRouterTransitionStart = reportRouteChange;
