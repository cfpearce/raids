-- Creates the database role the Lambda logs in as and links it to the Lambda's IAM role.
-- Run as the DSQL admin user after schema.sql. Replace the ARN with the LambdaRoleArn
-- output from the CloudFormation stack (deploy.sh prints it).

CREATE ROLE raid_app WITH LOGIN;

AWS IAM GRANT raid_app TO 'arn:aws:iam::123456789012:role/REPLACE-WITH-LambdaRoleArn';

GRANT USAGE ON SCHEMA public TO raid_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON projects, categories, items TO raid_app;
