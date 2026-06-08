import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://wzabsklsrxkdezsawgly.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind6YWJza2xzcnhrZGV6c2F3Z2x5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5MTUwMjgsImV4cCI6MjA5NjQ5MTAyOH0.L366HpP9GOcG17rnOKgx33LC44CUaXqhcH5uXg7OyYo";

export const supabase = createClient(supabaseUrl, supabaseKey);