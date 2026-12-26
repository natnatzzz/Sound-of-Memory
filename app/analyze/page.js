import { redirect } from 'next/navigation';
import { analysisAuthorized } from '../../lib/analysis-auth';
import { transaction } from '../../lib/db';
import { dashboardData } from '../../lib/dashboard-data.mjs';
import Dashboard from './dashboard';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const metadata = {title:'Analyze Data · Sound of Numbers'};
export default async function AnalysisPage() {
 if (!(await analysisAuthorized())) redirect('/analyze/login');
 const data=await transaction(dashboardData, {readOnly:true});
 return <Dashboard data={data}/>;
}
