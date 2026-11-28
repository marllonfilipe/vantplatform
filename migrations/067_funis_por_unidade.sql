ALTER TABLE vant.pipelines ADD COLUMN unit_id uuid,
 ADD CONSTRAINT pipelines_business_unit FOREIGN KEY(tenant_id,unit_id) REFERENCES vant.business_units(tenant_id,id);
CREATE INDEX pipelines_by_unit ON vant.pipelines(tenant_id,unit_id,id);
