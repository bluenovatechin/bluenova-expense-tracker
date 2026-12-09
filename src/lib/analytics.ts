import type {
  LedgerEntry,
  PettyCashAdvance,
  Profile,
  Project,
  SalaryAllocation,
  Team,
} from '@/types/domain';

export interface ProjectPnL {
  projectId: string;
  projectName: string;
  clientId: string;
  budget: number;
  creditsReceived: number;
  pendingInvoiced: number;
  pendingBalance: number;
  directExpenses: number;
  allocatedPeopleCost: number;
  totalCost: number;
  netProfit: number;
  marginPercent: number;
  budgetUsedPercent: number;
  isOverBudgetAlert: boolean;
}

export interface TeamSpendSummary {
  teamId: string;
  teamName: string;
  color: string;
  directSpend: number;
}

export interface ExecutiveSummary {
  totalCredits: number;
  totalDirectProjectDebits: number;
  totalOverheadDebits: number;
  totalAllocatedPeopleCost: number;
  totalCost: number;
  netProfit: number;
  marginPercent: number;
}

export function computeProjectPnL(
  project: Project,
  ledgerEntries: LedgerEntry[],
  allocations: SalaryAllocation[]
): ProjectPnL {
  const validEntries = ledgerEntries.filter(
    (e) => e.project_id === project.id && e.approval_status !== 'REJECTED'
  );

  const creditsReceived = validEntries
    .filter((e) => e.type === 'CREDIT' && e.payment_status === 'PAID')
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const pendingInvoiced = validEntries
    .filter((e) => e.type === 'CREDIT' && e.payment_status !== 'PAID')
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const directExpenses = validEntries
    .filter((e) => e.type === 'DEBIT')
    .reduce((sum, e) => sum + Number(e.amount), 0);

  const allocatedPeopleCost = allocations
    .filter((a) => a.project_id === project.id)
    .reduce((sum, a) => sum + Number(a.allocated_amount), 0);

  const totalCost = directExpenses + allocatedPeopleCost;
  const netProfit = creditsReceived - totalCost;
  const budget = Number(project.budget) || 0;
  const pendingBalance = Math.max(0, budget - creditsReceived);
  const marginPercent = creditsReceived > 0 ? (netProfit / creditsReceived) * 100 : 0;
  const budgetUsedPercent = budget > 0 ? (totalCost / budget) * 100 : 0;

  return {
    projectId: project.id,
    projectName: project.name,
    clientId: project.client_id,
    budget,
    creditsReceived,
    pendingInvoiced,
    pendingBalance,
    directExpenses,
    allocatedPeopleCost,
    totalCost,
    netProfit,
    marginPercent,
    budgetUsedPercent,
    isOverBudgetAlert: budget > 0 && budgetUsedPercent >= 80,
  };
}

export function computeTeamSpend(
  teams: Team[],
  ledgerEntries: LedgerEntry[]
): TeamSpendSummary[] {
  return teams.map((team) => {
    const directSpend = ledgerEntries
      .filter(
        (e) =>
          e.team_id === team.id &&
          e.type === 'DEBIT' &&
          e.approval_status !== 'REJECTED'
      )
      .reduce((sum, e) => sum + Number(e.amount), 0);
    return {
      teamId: team.id,
      teamName: team.name,
      color: team.color,
      directSpend,
    };
  });
}

export function computeExecutiveSummary(
  ledgerEntries: LedgerEntry[],
  allocations: SalaryAllocation[]
): ExecutiveSummary {
  const valid = ledgerEntries.filter((e) => e.approval_status !== 'REJECTED');
  const totalCredits = valid
    .filter((e) => e.type === 'CREDIT' && e.payment_status === 'PAID')
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const totalDirectProjectDebits = valid
    .filter((e) => e.type === 'DEBIT' && !e.is_overhead)
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const totalOverheadDebits = valid
    .filter((e) => e.type === 'DEBIT' && e.is_overhead)
    .reduce((sum, e) => sum + Number(e.amount), 0);
  const totalAllocatedPeopleCost = allocations.reduce(
    (sum, a) => sum + Number(a.allocated_amount),
    0
  );

  const totalCost =
    totalDirectProjectDebits + totalOverheadDebits + totalAllocatedPeopleCost;
  const netProfit = totalCredits - totalCost;
  const marginPercent = totalCredits > 0 ? (netProfit / totalCredits) * 100 : 0;

  return {
    totalCredits,
    totalDirectProjectDebits,
    totalOverheadDebits,
    totalAllocatedPeopleCost,
    totalCost,
    netProfit,
    marginPercent,
  };
}

export interface PettyCashBalance {
  personId: string;
  fullName: string;
  totalGiven: number;
  totalSpent: number;
  remainingBalance: number;
}

export function computePettyCashBalances(
  profiles: Profile[],
  advances: PettyCashAdvance[],
  ledgerEntries: LedgerEntry[]
): PettyCashBalance[] {
  return profiles
    .map((p) => {
      const totalGiven = advances
        .filter((a) => a.person_id === p.id)
        .reduce((sum, a) => sum + Number(a.amount), 0);
      const totalSpent = ledgerEntries
        .filter(
          (e) =>
            e.person_id === p.id &&
            e.type === 'DEBIT' &&
            e.account_name.toLowerCase().includes('petty') &&
            e.approval_status !== 'REJECTED'
        )
        .reduce((sum, e) => sum + Number(e.amount), 0);

      return {
        personId: p.id,
        fullName: p.full_name,
        totalGiven,
        totalSpent,
        remainingBalance: totalGiven - totalSpent,
      };
    })
    .filter((b) => b.totalGiven > 0 || b.totalSpent > 0);
}

export interface TaxSummary {
  outputTaxOnCredits: number;
  inputTaxOnDebits: number;
  netTaxPayable: number;
}

export function computeTaxSummary(ledgerEntries: LedgerEntry[]): TaxSummary {
  const valid = ledgerEntries.filter((e) => e.approval_status !== 'REJECTED');
  const outputTaxOnCredits = valid
    .filter((e) => e.type === 'CREDIT')
    .reduce((sum, e) => sum + Number(e.tax_amount || 0), 0);
  const inputTaxOnDebits = valid
    .filter((e) => e.type === 'DEBIT')
    .reduce((sum, e) => sum + Number(e.tax_amount || 0), 0);
  return {
    outputTaxOnCredits,
    inputTaxOnDebits,
    netTaxPayable: outputTaxOnCredits - inputTaxOnDebits,
  };
}
