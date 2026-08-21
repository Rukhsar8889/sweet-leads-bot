import { Header } from "@/components/homepage/header";
import { Hero } from "@/components/homepage/hero";
import { About } from "@/components/homepage/about";
import { Faqs } from "@/components/homepage/faqs";
import { Contact } from "@/components/homepage/contact";
import { Footer } from "@/components/homepage/footer";

export default function Home() {
  return (
    <>
      <Header />
      <Hero />
      <About />
      
      <Faqs />
      <Contact />
      <Footer />
    </>
  );

}
