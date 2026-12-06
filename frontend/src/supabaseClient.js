import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://ivflfxkjtrbfentjlkrb.supabase.co';
const supabaseKey = 'sb_publishable_2NmqWTTFtqpN3H1Ds2DnsQ_BUWAf3NY';

export const supabase = createClient(supabaseUrl, supabaseKey);