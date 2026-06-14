const supabaseUrl = "https://abtykvhdqqyvunultyvi.supabase.co";
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFidHlrdmhkcXF5dnVudWx0eXZpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY2ODg3NzYsImV4cCI6MjA5MjI2NDc3Nn0.9LcwPvfNC921XFDBKz4JxP4QdAxBeMlnoq7drsv2dQg";

if (!window.supabase) {
    console.error(" Supabase CDN not loaded");
} else {
    window.supabaseClient = window.supabase.createClient(
        supabaseUrl,
        supabaseKey
    );
    console.log(" Supabase client initialized");
}