import { Skeleton } from "@/app/_components/skeleton";

function HeaderSkeleton() {
  return (
    <div className="space-y-2">
      <Skeleton className="h-7 w-36" />
      <Skeleton className="h-4 w-64 max-w-full" />
    </div>
  );
}

export function InicioSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-7 w-56 max-w-full" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-12 rounded-xl" />
        <Skeleton className="h-11 rounded-xl" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-28 rounded-2xl" />
      </div>
      <Skeleton className="h-24 rounded-2xl" />
      <div className="space-y-2">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
        <Skeleton className="h-16 rounded-xl" />
      </div>
    </div>
  );
}

export function AgendaSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <HeaderSkeleton />
      <Skeleton className="h-28 rounded-xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}

export function ServiciosSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <HeaderSkeleton />
      <Skeleton className="h-56 rounded-xl" />
      <div className="space-y-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
    </div>
  );
}

export function BarberosSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <HeaderSkeleton />
      <Skeleton className="h-48 rounded-xl" />
      <div className="space-y-3">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
    </div>
  );
}

export function HorariosSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <HeaderSkeleton />
      <Skeleton className="h-24 rounded-xl" />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}

export function PerfilSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <HeaderSkeleton />
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

export function AjustesSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <HeaderSkeleton />
      <Skeleton className="h-96 rounded-xl" />
    </div>
  );
}

export function PromocionesSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <HeaderSkeleton />
      <div className="grid grid-cols-2 gap-3">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-24 rounded-2xl" />
      </div>
      <Skeleton className="h-56 rounded-[20px]" />
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-48 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
    </div>
  );
}

export function MarcaSkeleton() {
  return (
    <div className="space-y-6" aria-hidden="true">
      <HeaderSkeleton />
      <Skeleton className="h-56 rounded-xl" />
      <Skeleton className="h-72 rounded-xl" />
      <Skeleton className="h-56 rounded-xl" />
      <Skeleton className="h-44 rounded-xl" />
    </div>
  );
}

export function AvisosSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <HeaderSkeleton />
      <Skeleton className="h-64 rounded-xl" />
      <div className="space-y-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
    </div>
  );
}
