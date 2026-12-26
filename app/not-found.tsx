import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6 pt-24">
      <div className="text-center space-y-4 max-w-md">
        <p className="text-sm font-semibold tracking-widest text-indigo-500 uppercase">
          Error 404
        </p>
        <h1 className="text-4xl font-extrabold tracking-tight">
          Page not found
        </h1>
        <p className="text-slate-500 dark:text-slate-400">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-5 py-3 transition"
        >
          Back to home
        </Link>
      </div>
    </main>
  );
}
