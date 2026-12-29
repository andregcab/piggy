import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { getBudgets, getCategoryWithCount } from '@/api/categories';
import type { Category } from '@/types';
import { useCategories } from '@/hooks/useCategories';
import { useCategoryMutations } from '@/hooks/useCategoryMutations';
import { parseKeywords } from '@/lib/format-utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Info, Search, Plus } from 'lucide-react';
import { LoadingSpinner } from '@/components/LoadingSpinner';
import { CategoryCreateDialog } from '@/components/categories/CategoryCreateDialog';
import { CategoryDeleteDialog } from '@/components/categories/CategoryDeleteDialog';
import { CategoryTableRow } from '@/components/categories/CategoryTableRow';
import { CategoryCard } from '@/components/categories/CategoryCard';
import { MerchantRulesCard } from '@/components/categories/MerchantRulesCard';

export function Categories() {
  const { data: categories = [], isLoading } = useCategories();
  const { data: budgets = [] } = useQuery({
    queryKey: ['category-budgets'],
    queryFn: getBudgets,
  });
  const budgetByCategory = Object.fromEntries(
    budgets.map((b) => [b.categoryId, b.amount]),
  );

  const {
    createMutation,
    updateMutation,
    deleteMutation,
    budgetMutation,
    removeBudgetMutation,
  } = useCategoryMutations();

  const [search, setSearch] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editIsFixed, setEditIsFixed] = useState(false);
  const [editKeywords, setEditKeywords] = useState('');
  const [editBudgetAmount, setEditBudgetAmount] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
    transactionCount: number;
  } | null>(null);
  const [migrateToId, setMigrateToId] = useState('');

  const resetEditState = () => {
    setEditId(null);
    setEditName('');
    setEditIsFixed(false);
    setEditKeywords('');
    setEditBudgetAmount('');
  };

  async function handleDeleteClick(cat: Category) {
    const data = await getCategoryWithCount(cat.id);
    setDeleteTarget({
      id: data.id,
      name: data.name,
      transactionCount: data.transactionCount,
    });
    setMigrateToId('');
  }

  function handleEditSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editId || !editName.trim()) return;

    const id = editId;
    const trimmedBudget = editBudgetAmount.trim();
    const parsedBudget = trimmedBudget === '' ? NaN : parseFloat(trimmedBudget);
    const hasExistingBudget = budgetByCategory[id] != null;

    updateMutation.mutate(
      {
        id,
        body: {
          name: editName.trim(),
          isFixed: editIsFixed,
          keywords: parseKeywords(editKeywords),
        },
      },
      {
        onSuccess: () => {
          if (trimmedBudget === '' || isNaN(parsedBudget) || parsedBudget < 0) {
            if (hasExistingBudget) {
              removeBudgetMutation.mutate(id, {
                onSuccess: resetEditState,
              });
            } else {
              resetEditState();
            }
          } else {
            budgetMutation.mutate(
              { categoryId: id, amount: parsedBudget },
              { onSuccess: resetEditState },
            );
          }
        },
      },
    );
  }

  const needle = search.trim().toLowerCase();
  const filtered = categories.filter((c) =>
    [c.name, ...(c.keywords ?? [])].some((text) => text.toLowerCase().includes(needle)),
  );
  const groups = [
    { title: 'Fixed costs', rows: filtered.filter((c) => c.isFixed) },
    { title: 'Variable spending', rows: filtered.filter((c) => !c.isFixed) },
  ];
  const rowProps = {
    budgetByCategory,
    editId,
    editName,
    editIsFixed,
    editKeywords,
    editBudgetAmount,
    onEditNameChange: setEditName,
    onEditIsFixedChange: setEditIsFixed,
    onEditKeywordsChange: setEditKeywords,
    onEditBudgetAmountChange: setEditBudgetAmount,
    onEditSave: handleEditSave,
    onEditCancel: resetEditState,
    onEditStart: (c: Category) => {
      setEditId(c.id);
      setEditName(c.name);
      setEditIsFixed(c.isFixed ?? false);
      setEditKeywords((c.keywords ?? []).join(', '));
      setEditBudgetAmount(String(budgetByCategory[c.id] ?? ''));
    },
    onDeleteClick: handleDeleteClick,
    deleteMutation,
  };
  if (isLoading) {
    return <LoadingSpinner message="Loading categories..." />;
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Categories</h1>
        <CategoryCreateDialog
          createMutation={createMutation}
          budgetMutation={budgetMutation}
          trigger={
            <Button>
              <Plus />
              Add category
            </Button>
          }
        />
      </div>
      <CategoryDeleteDialog
        target={deleteTarget}
        categories={categories}
        migrateToId={migrateToId}
        onMigrateChange={setMigrateToId}
        onClose={() => {
          setDeleteTarget(null);
          setMigrateToId('');
        }}
        deleteMutation={deleteMutation}
      />
      <div className="mt-5 flex items-center gap-3">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="absolute left-3 top-3 size-4 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label="Search categories"
            placeholder="Search categories or keywords"
            className="h-10 pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="inline-flex text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
              aria-label="More information"
            >
              <Info className="h-4 w-4" />
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-72 text-sm" align="start">
            Edit names, set budgets, or delete. Keywords auto-categorize transactions:
            the category name always matches (e.g. &quot;Netflix&quot; →
            &quot;netflix&quot;). Add extras like &quot;dining&quot; or &quot;Food &amp;
            Drink&quot; to map bank export types.
          </PopoverContent>
        </Popover>
      </div>
      {!filtered.length && (
        <p className="mt-6 text-muted-foreground">No categories found.</p>
      )}
      {groups.map(
        ({ title, rows }) =>
          rows.length > 0 && (
            <Card className="mt-5" key={title}>
              <CardHeader>
                <CardTitle>
                  {title}{' '}
                  <span className="ml-1 text-sm font-normal text-muted-foreground">
                    {rows.length}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="divide-y lg:hidden">
                  {rows.map((cat) => (
                    <CategoryCard key={cat.id} category={cat} {...rowProps} />
                  ))}
                </div>
                <div className="hidden lg:block">
                  <Table className="w-full table-fixed">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-[180px]">Name</TableHead>
                        <TableHead className="w-[130px]">Monthly budget</TableHead>
                        <TableHead className="w-[60px] text-center">Fixed</TableHead>
                        <TableHead className="w-[200px] min-w-[200px]">
                          Keywords{' '}
                          <span className="font-normal text-muted-foreground">
                            (comma-separated)
                          </span>
                        </TableHead>
                        <TableHead className="w-[170px] pl-8">Actions</TableHead>
                      </TableRow>
                    </TableHeader>

                    <TableBody>
                      {rows.map((cat) => (
                        <CategoryTableRow key={cat.id} category={cat} {...rowProps} />
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          ),
      )}
      <MerchantRulesCard />
    </div>
  );
}
