import { carrierBySlug } from '@shared/carriers';
import { useParams } from 'react-router';
import { NotFound } from '@/pages/NotFound';
import { ToolPage } from '@/pages/ToolPage';

export function CarrierPage() {
  const carrier = carrierBySlug(useParams().carrier);
  return carrier ? <ToolPage key={carrier.slug} carrier={carrier} /> : <NotFound />;
}
