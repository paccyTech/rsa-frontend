import Image, { StaticImageData } from 'next/image';

interface LaptopMockupProps {
  screenshot: StaticImageData | string;
  alt: string;
  className?: string;
}

export function LaptopMockup({ screenshot, alt, className = '' }: LaptopMockupProps) {
  return (
    <div className={`relative max-w-2xl mx-auto ${className}`}>
      {/* Laptop Frame */}
      <div className="relative">
        {/* Laptop Screen */}
        <div className="relative border-[6px] border-gray-800 rounded-t-xl w-full h-0 pb-[60%] overflow-hidden">
          <div className="absolute inset-0 bg-gray-900">
            <Image
              src={screenshot}
              alt={alt}
              fill
              className="object-contain p-1"
              quality={100}
              priority
            />
          </div>
          {/* Screen reflection effect */}
          <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
        </div>
        
        {/* Laptop Base */}
        <div className="relative mx-auto w-[105%] h-4 bg-gradient-to-b from-gray-700 to-gray-800 rounded-b-md">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/5 h-0.5 bg-gray-600 rounded-b-sm" />
        </div>
      </div>
      
      {/* Glow effect */}
      <div className="absolute -z-10 inset-0 bg-blue-500/10 blur-2xl rounded-full scale-90" />
    </div>
  );
}
