
-- ENUMS
CREATE TYPE public.app_role AS ENUM ('customer','worker','admin');
CREATE TYPE public.booking_status AS ENUM ('pending','accepted','rejected','in_progress','completed','cancelled');
CREATE TYPE public.urgency_level AS ENUM ('normal','urgent','emergency');
CREATE TYPE public.payment_status AS ENUM ('pending','paid','refunded','failed');

-- UPDATED AT
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

-- PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT,
  phone TEXT,
  location TEXT,
  avatar_url TEXT,
  bio TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO anon;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_public_read" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- USER ROLES
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  role public.app_role NOT NULL DEFAULT 'customer',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT, INSERT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE POLICY "roles_read_own" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "roles_insert_own" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND role <> 'admin');

-- NEW USER TRIGGER
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, location, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''),
    NEW.email,
    NEW.raw_user_meta_data->>'phone',
    NEW.raw_user_meta_data->>'location',
    NEW.raw_user_meta_data->>'avatar_url'
  ) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'customer'))
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- SKILLS
CREATE TABLE public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'general',
  icon TEXT,
  base_price NUMERIC(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.skills TO anon, authenticated;
GRANT ALL ON public.skills TO service_role;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "skills_public_read" ON public.skills FOR SELECT USING (true);
CREATE POLICY "skills_admin_all" ON public.skills FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- WORKER PROFILES
CREATE TABLE public.worker_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  headline TEXT NOT NULL DEFAULT '',
  experience_years INT NOT NULL DEFAULT 0,
  hourly_rate NUMERIC(10,2) NOT NULL DEFAULT 0,
  rating NUMERIC(3,2) NOT NULL DEFAULT 0,
  reviews_count INT NOT NULL DEFAULT 0,
  jobs_completed INT NOT NULL DEFAULT 0,
  is_available BOOLEAN NOT NULL DEFAULT true,
  is_verified BOOLEAN NOT NULL DEFAULT false,
  service_area TEXT,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  certificates JSONB NOT NULL DEFAULT '[]'::jsonb,
  portfolio JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.worker_profiles TO authenticated;
GRANT SELECT ON public.worker_profiles TO anon;
GRANT ALL ON public.worker_profiles TO service_role;
ALTER TABLE public.worker_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "workers_public_read" ON public.worker_profiles FOR SELECT USING (true);
CREATE POLICY "workers_manage_own" ON public.worker_profiles FOR ALL TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(),'admin')) WITH CHECK (auth.uid() = user_id OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER trg_worker_updated BEFORE UPDATE ON public.worker_profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- WORKER SKILLS
CREATE TABLE public.worker_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES public.worker_profiles(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  UNIQUE (worker_id, skill_id)
);
GRANT SELECT, INSERT, DELETE ON public.worker_skills TO authenticated;
GRANT SELECT ON public.worker_skills TO anon;
GRANT ALL ON public.worker_skills TO service_role;
ALTER TABLE public.worker_skills ENABLE ROW LEVEL SECURITY;
CREATE POLICY "worker_skills_public_read" ON public.worker_skills FOR SELECT USING (true);
CREATE POLICY "worker_skills_manage_own" ON public.worker_skills FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.worker_profiles w WHERE w.id = worker_id AND w.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.worker_profiles w WHERE w.id = worker_id AND w.user_id = auth.uid()));

-- SERVICES
CREATE TABLE public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  worker_id UUID NOT NULL REFERENCES public.worker_profiles(id) ON DELETE CASCADE,
  skill_id UUID REFERENCES public.skills(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  duration_minutes INT NOT NULL DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services TO authenticated;
GRANT SELECT ON public.services TO anon;
GRANT ALL ON public.services TO service_role;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "services_public_read" ON public.services FOR SELECT USING (true);
CREATE POLICY "services_manage_own" ON public.services FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.worker_profiles w WHERE w.id = worker_id AND w.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.worker_profiles w WHERE w.id = worker_id AND w.user_id = auth.uid()));

-- BOOKINGS
CREATE TABLE public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL,
  worker_id UUID NOT NULL REFERENCES public.worker_profiles(id) ON DELETE CASCADE,
  service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
  skill_id UUID REFERENCES public.skills(id) ON DELETE SET NULL,
  scheduled_at TIMESTAMPTZ,
  address TEXT,
  urgency public.urgency_level NOT NULL DEFAULT 'normal',
  status public.booking_status NOT NULL DEFAULT 'pending',
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO authenticated;
GRANT ALL ON public.bookings TO service_role;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "bookings_read" ON public.bookings FOR SELECT TO authenticated USING (
  auth.uid() = customer_id
  OR EXISTS (SELECT 1 FROM public.worker_profiles w WHERE w.id = worker_id AND w.user_id = auth.uid())
  OR public.has_role(auth.uid(),'admin')
);
CREATE POLICY "bookings_insert_customer" ON public.bookings FOR INSERT TO authenticated WITH CHECK (auth.uid() = customer_id);
CREATE POLICY "bookings_update" ON public.bookings FOR UPDATE TO authenticated USING (
  auth.uid() = customer_id
  OR EXISTS (SELECT 1 FROM public.worker_profiles w WHERE w.id = worker_id AND w.user_id = auth.uid())
  OR public.has_role(auth.uid(),'admin')
);
CREATE TRIGGER trg_bookings_updated BEFORE UPDATE ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- PAYMENTS
CREATE TABLE public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL,
  amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  method TEXT NOT NULL DEFAULT 'card',
  status public.payment_status NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "payments_read" ON public.payments FOR SELECT TO authenticated USING (
  auth.uid() = customer_id
  OR public.has_role(auth.uid(),'admin')
  OR EXISTS (SELECT 1 FROM public.bookings b JOIN public.worker_profiles w ON w.id = b.worker_id WHERE b.id = booking_id AND w.user_id = auth.uid())
);
CREATE POLICY "payments_insert_own" ON public.payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = customer_id);

-- REVIEWS
CREATE TABLE public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES public.worker_profiles(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL,
  rating INT NOT NULL DEFAULT 5,
  comment TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT SELECT ON public.reviews TO anon;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reviews_public_read" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "reviews_manage_own" ON public.reviews FOR ALL TO authenticated USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

-- NOTIFICATIONS
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  type TEXT NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notifications_own" ON public.notifications FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- CHAT MESSAGES
CREATE TABLE public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID REFERENCES public.bookings(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL,
  receiver_id UUID NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.chat_messages TO authenticated;
GRANT ALL ON public.chat_messages TO service_role;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "chat_read" ON public.chat_messages FOR SELECT TO authenticated USING (auth.uid() = sender_id OR auth.uid() = receiver_id);
CREATE POLICY "chat_send" ON public.chat_messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = sender_id);
CREATE POLICY "chat_update" ON public.chat_messages FOR UPDATE TO authenticated USING (auth.uid() = receiver_id);

-- FAVORITES
CREATE TABLE public.favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL,
  worker_id UUID NOT NULL REFERENCES public.worker_profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (customer_id, worker_id)
);
GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;
GRANT ALL ON public.favorites TO service_role;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "favorites_own" ON public.favorites FOR ALL TO authenticated USING (auth.uid() = customer_id) WITH CHECK (auth.uid() = customer_id);

-- SEED SKILLS
INSERT INTO public.skills (name, category, icon, base_price) VALUES
 ('Electrician','home','Zap',350),
 ('Plumber','home','Droplets',300),
 ('Carpenter','home','Hammer',400),
 ('Painter','home','Paintbrush',280),
 ('AC Technician','appliance','Wind',500),
 ('Mechanic','vehicle','Wrench',450),
 ('Tutor','education','GraduationCap',600),
 ('House Cleaner','home','Sparkles',250),
 ('Appliance Repair','appliance','Cog',380),
 ('Pest Control','home','Bug',700);

-- SEED DEMO WORKERS
WITH new_profiles AS (
  INSERT INTO public.profiles (id, full_name, email, phone, location, avatar_url, bio) VALUES
   ('11111111-1111-1111-1111-111111111101','Ravi Kumar','ravi.demo@skilllink.ai','+91 90000 00001','MVP Colony, Visakhapatnam','https://i.pravatar.cc/150?img=12','Licensed electrician with 8 years of residential and commercial experience.'),
   ('11111111-1111-1111-1111-111111111102','Suresh Naidu','suresh.demo@skilllink.ai','+91 90000 00002','Dwaraka Nagar, Visakhapatnam','https://i.pravatar.cc/150?img=33','Emergency plumbing specialist, available round the clock.'),
   ('11111111-1111-1111-1111-111111111103','Anil Verma','anil.demo@skilllink.ai','+91 90000 00003','Gajuwaka, Visakhapatnam','https://i.pravatar.cc/150?img=52','Custom furniture and modular carpentry.'),
   ('11111111-1111-1111-1111-111111111104','Priya Sharma','priya.demo@skilllink.ai','+91 90000 00004','Seethammadhara, Visakhapatnam','https://i.pravatar.cc/150?img=45','Interior and exterior painting with premium finishes.'),
   ('11111111-1111-1111-1111-111111111105','Mohan Rao','mohan.demo@skilllink.ai','+91 90000 00005','MVP Colony, Visakhapatnam','https://i.pravatar.cc/150?img=68','Split and window AC installation, servicing and gas refill.'),
   ('11111111-1111-1111-1111-111111111106','Lakshmi Devi','lakshmi.demo@skilllink.ai','+91 90000 00006','Madhurawada, Visakhapatnam','https://i.pravatar.cc/150?img=27','Deep cleaning and regular housekeeping services.')
  RETURNING id
)
SELECT 1 FROM new_profiles LIMIT 1;

INSERT INTO public.user_roles (user_id, role) VALUES
 ('11111111-1111-1111-1111-111111111101','worker'),
 ('11111111-1111-1111-1111-111111111102','worker'),
 ('11111111-1111-1111-1111-111111111103','worker'),
 ('11111111-1111-1111-1111-111111111104','worker'),
 ('11111111-1111-1111-1111-111111111105','worker'),
 ('11111111-1111-1111-1111-111111111106','worker');

INSERT INTO public.worker_profiles (id, user_id, headline, experience_years, hourly_rate, rating, reviews_count, jobs_completed, is_available, is_verified, service_area, latitude, longitude) VALUES
 ('22222222-2222-2222-2222-222222222201','11111111-1111-1111-1111-111111111101','Certified Electrician · Wiring & Repairs',8,350,4.90,127,340,true,true,'MVP Colony',17.7400,83.3350),
 ('22222222-2222-2222-2222-222222222202','11111111-1111-1111-1111-111111111102','24/7 Emergency Plumber',6,300,4.70,98,265,true,true,'Dwaraka Nagar',17.7280,83.3050),
 ('22222222-2222-2222-2222-222222222203','11111111-1111-1111-1111-111111111103','Carpenter · Modular Furniture',10,400,4.80,145,410,false,true,'Gajuwaka',17.6800,83.2100),
 ('22222222-2222-2222-2222-222222222204','11111111-1111-1111-1111-111111111104','Painter · Interior & Exterior',5,280,4.60,72,180,true,true,'Seethammadhara',17.7450,83.3200),
 ('22222222-2222-2222-2222-222222222205','11111111-1111-1111-1111-111111111105','AC Technician · Install & Service',7,500,4.85,110,300,true,true,'MVP Colony',17.7420,83.3400),
 ('22222222-2222-2222-2222-222222222206','11111111-1111-1111-1111-111111111106','House Cleaning Professional',4,250,4.50,64,220,true,false,'Madhurawada',17.8200,83.3600);

INSERT INTO public.worker_skills (worker_id, skill_id)
SELECT m.wid, s.id
FROM (VALUES
 ('22222222-2222-2222-2222-222222222201'::uuid,'Electrician'),
 ('22222222-2222-2222-2222-222222222202'::uuid,'Plumber'),
 ('22222222-2222-2222-2222-222222222203'::uuid,'Carpenter'),
 ('22222222-2222-2222-2222-222222222204'::uuid,'Painter'),
 ('22222222-2222-2222-2222-222222222205'::uuid,'AC Technician'),
 ('22222222-2222-2222-2222-222222222206'::uuid,'House Cleaner')
) AS m(wid, skill)
JOIN public.skills s ON s.name = m.skill;
