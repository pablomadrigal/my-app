import { ReactNode } from 'react';

interface HeaderProps {
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
}

export default function Header({ title, description, children, className = '' }: HeaderProps) {
  return (
    <div className={`bg-card border-b border-border ${className}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 min-w-0">
            <h1 className="text-3xl font-bold text-foreground sm:text-4xl">
              {title}
            </h1>
            {description && (
              <p className="mt-2 text-lg text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {children && (
            <div className="mt-4 sm:mt-0 sm:ml-4">
              {children}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
