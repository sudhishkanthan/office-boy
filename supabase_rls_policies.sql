-- ----------------------------------------------------
-- Supabase Row Level Security (RLS) Policies DDL
-- ----------------------------------------------------
-- Copy and execute this SQL in your Supabase SQL Editor.
-- Make sure the office_boy_data table is created first.

-- Enable Row Level Security
ALTER TABLE office_boy_data ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to allow safe re-runs)
DROP POLICY IF EXISTS select_policy ON office_boy_data;
DROP POLICY IF EXISTS insert_policy ON office_boy_data;
DROP POLICY IF EXISTS update_policy ON office_boy_data;
DROP POLICY IF EXISTS delete_policy ON office_boy_data;

-- 1. SELECT (Read) Policy
CREATE POLICY select_policy ON office_boy_data
FOR SELECT
TO public
USING (
  -- Check matching company context (tenant isolation)
  (
    company_id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id')
    OR
    (collection = 'companies' AND id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id'))
  )
  AND (
    -- Admin role has full access to all collections inside their company
    ((current_setting('request.headers', true)::jsonb ->> 'x-user-role') = 'Admin')
    
    OR
    
    -- Staff role has restricted access within their company
    (
      ((current_setting('request.headers', true)::jsonb ->> 'x-user-role') = 'Staff')
      AND (
        -- Tasks: Only tasks assigned to the user, co-assigned, verified by them, or containing their tickets
        (collection = 'tasks' AND (
          data ->> 'assignedStaffId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data -> 'assignedStaffIds' ? (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'verificationCheckerId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data -> 'tickets' @> jsonb_build_array(jsonb_build_object('assignedTo', (current_setting('request.headers', true)::jsonb ->> 'x-user-id')))
        ))
        
        OR
        
        -- Documents: Received by the user, shared with their email, or linked to an assigned task
        (collection = 'documents' AND (
          data ->> 'receivedById' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data -> 'sharedStaffEmails' ? (current_setting('request.headers', true)::jsonb ->> 'x-user-email')
          OR (
            data ->> 'linkedTaskId' IS NOT NULL 
            AND EXISTS (
              SELECT 1 FROM office_boy_data t 
              WHERE t.collection = 'tasks' 
                AND t.id = data ->> 'linkedTaskId'
                AND (
                  t.data ->> 'assignedStaffId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
                  OR t.data -> 'assignedStaffIds' ? (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
                  OR t.data ->> 'verificationCheckerId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
                  OR t.data -> 'tickets' @> jsonb_build_array(jsonb_build_object('assignedTo', (current_setting('request.headers', true)::jsonb ->> 'x-user-id')))
                )
            )
          )
        ))
        
        OR
        
        -- Attendance / Reports / Timesheets: Staff member's own logs
        (collection IN ('attendance', 'reports', 'timesheets') AND (
          data ->> 'staffId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'userId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'receivedById' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
        ))
        
        OR
        
        -- Clients, Workflows, Companies: Permitted metadata
        (collection IN ('clients', 'workflows', 'companies'))
        
        OR
        
        -- Staff: Roster list check (names and spec, sensitive fields can be restricted)
        (collection = 'staff')
      )
    )
  )
  
  OR
  
  -- Temporary email-based access (used for login and discovery of user's own profile/company details)
  (
    (current_setting('request.headers', true)::jsonb ->> 'x-user-email') IS NOT NULL
    AND (
      (collection = 'companies' AND (
        data ->> 'ownerEmail' = (current_setting('request.headers', true)::jsonb ->> 'x-user-email')
        OR data -> 'invitedEmails' ? (current_setting('request.headers', true)::jsonb ->> 'x-user-email')
      ))
      OR
      (collection = 'staff' AND data ->> 'email' = (current_setting('request.headers', true)::jsonb ->> 'x-user-email'))
    )
  )
);

-- 2. INSERT Policy
CREATE POLICY insert_policy ON office_boy_data
FOR INSERT
TO public
WITH CHECK (
  (
    company_id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id')
    OR
    (collection = 'companies' AND id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id'))
  )
  AND (
    -- Admin role has full insert access
    ((current_setting('request.headers', true)::jsonb ->> 'x-user-role') = 'Admin')
    
    OR
    
    -- Staff role can only insert documents they received, or their own logs
    (
      ((current_setting('request.headers', true)::jsonb ->> 'x-user-role') = 'Staff')
      AND (
        (collection = 'documents' AND (
          data ->> 'receivedById' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
        ))
        
        OR
        
        (collection IN ('attendance', 'reports', 'timesheets') AND (
          data ->> 'staffId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'userId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'receivedById' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
        ))
      )
    )
  )
);

-- 3. UPDATE Policy
CREATE POLICY update_policy ON office_boy_data
FOR UPDATE
TO public
USING (
  (
    company_id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id')
    OR
    (collection = 'companies' AND id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id'))
  )
  AND (
    -- Admin can update anything in their company
    ((current_setting('request.headers', true)::jsonb ->> 'x-user-role') = 'Admin')
    
    OR
    
    -- Staff can only update their assigned tasks, documents they received, or their own logs
    (
      ((current_setting('request.headers', true)::jsonb ->> 'x-user-role') = 'Staff')
      AND (
        (collection = 'tasks' AND (
          data ->> 'assignedStaffId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data -> 'assignedStaffIds' ? (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'verificationCheckerId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data -> 'tickets' @> jsonb_build_array(jsonb_build_object('assignedTo', (current_setting('request.headers', true)::jsonb ->> 'x-user-id')))
        ))
        
        OR
        
        (collection = 'documents' AND (
          data ->> 'receivedById' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
        ))
        
        OR
        
        (collection IN ('attendance', 'reports', 'timesheets') AND (
          data ->> 'staffId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'userId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'receivedById' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
        ))
      )
    )
  )
)
WITH CHECK (
  (
    company_id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id')
    OR
    (collection = 'companies' AND id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id'))
  )
  AND (
    ((current_setting('request.headers', true)::jsonb ->> 'x-user-role') = 'Admin')
    
    OR
    
    (
      ((current_setting('request.headers', true)::jsonb ->> 'x-user-role') = 'Staff')
      AND (
        (collection = 'tasks' AND (
          data ->> 'assignedStaffId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data -> 'assignedStaffIds' ? (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'verificationCheckerId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data -> 'tickets' @> jsonb_build_array(jsonb_build_object('assignedTo', (current_setting('request.headers', true)::jsonb ->> 'x-user-id')))
        ))
        
        OR
        
        (collection = 'documents' AND (
          data ->> 'receivedById' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
        ))
        
        OR
        
        (collection IN ('attendance', 'reports', 'timesheets') AND (
          data ->> 'staffId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'userId' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
          OR data ->> 'receivedById' = (current_setting('request.headers', true)::jsonb ->> 'x-user-id')
        ))
      )
    )
  )
);

-- 4. DELETE Policy
CREATE POLICY delete_policy ON office_boy_data
FOR DELETE
TO public
USING (
  (
    company_id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id')
    OR
    (collection = 'companies' AND id = (current_setting('request.headers', true)::jsonb ->> 'x-user-company-id'))
  )
  AND (
    -- Only Admins can delete documents/tasks/etc. Staff cannot delete anything.
    ((current_setting('request.headers', true)::jsonb ->> 'x-user-role') = 'Admin')
  )
);
