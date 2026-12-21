import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from '@/components/common/states';
import { EmailList } from '@/components/email/EmailList';
import { useGmailSearch } from '@/hooks/queries';

export default function SearchResults() {
  const [sp] = useSearchParams();
  const q = (sp.get('q') || '').trim();
  const { data, isLoading, isError, error, refetch } = useGmailSearch(q);
  return (
    <>
      <PageHeader title={q ? `Results for "${q}"` : 'Search'} description="Searches your whole Gmail mailbox using Gmail's own syntax, for example from:anna has:attachment newer_than:7d." />
      <Card>
        {!q ? <EmptyState icon={Search} title="Type a search above" description="Use the search bar at the top of the page." />
          : isLoading ? <ListSkeleton rows={6} />
          : isError ? <ErrorState error={error} onRetry={refetch} />
          : data.items.length ? <EmailList items={data.items} motionKey={q} />
          : <EmptyState icon={Search} title="Nothing found" description="Try fewer words or a different Gmail search operator." />}
      </Card>
    </>
  );
}
