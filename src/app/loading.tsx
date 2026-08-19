export default function Loading() {
  return (
    <div className="flex flex-1 items-center justify-center bg-background">
      <div
        className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none"
        role="status"
        aria-label="Loading"
      />
    </div>
  );
}
