<?php
/* Copy this file to assistant-key.php (same folder) and fill it in. Never commit assistant-key.php. */
return [
  'anthropic_key'     => 'sk-ant-...',                 // console.anthropic.com → API keys
  'supabase_url'      => 'https://YOUR-PROJECT.supabase.co',
  'supabase_anon_key' => 'YOUR-ANON-KEY',
  'model'             => 'claude-haiku-5-5',           // fast and low-cost; 'claude-sonnet-5-5' is smarter
  'daily_limit'       => 400,                          // questions per person per day
];
