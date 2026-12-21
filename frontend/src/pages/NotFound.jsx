import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '@/components/common/states';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return <EmptyState className="py-24" icon={Compass} title="Page not found" description="The page you are looking for does not exist or was moved." action={<Button asChild><Link to="/">Back to overview</Link></Button>} />;
}
