import Image from 'next/image';
import Link from 'next/link';
import { BrandLockup } from '@hitech/ui';
import { company } from '@/config/company';

export function Brand({ inverse = false, source }: { inverse?: boolean; source?: string }) {
  const logo = source || (inverse ? company.logo.dark : company.logo.light);
  return <Link className="brand" href="/" aria-label={`${company.name} home`}>
    <BrandLockup name={company.name} inverse={inverse} mark={<Image src={logo} width={96} height={96} alt="" unoptimized loading="eager" />} />
  </Link>;
}
