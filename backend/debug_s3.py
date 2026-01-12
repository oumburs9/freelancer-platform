import boto3
import requests
from botocore.exceptions import ClientError

S3_ACCESS_KEY = "AKIA3ETPXFJGJVSFMZPX"
S3_SECRET_KEY = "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"
S3_BUCKET_NAME = "s3videocrafter"
S3_REGION = "us-east-1"

s3 = boto3.client(
    's3',
    aws_access_key_id=S3_ACCESS_KEY,
    aws_secret_access_key=S3_SECRET_KEY,
    region_name=S3_REGION
)

def check_cors():
    print("Checking CORS configuration...")
    try:
        response = s3.get_bucket_cors(Bucket=S3_BUCKET_NAME)
        print("Current CORS Rules:")
        for rule in response['CORSRules']:
            print(rule)
    except ClientError as e:
        if e.response['Error']['Code'] == 'NoSuchCORSConfiguration':
            print("No CORS configuration found.")
        else:
            print(f"Error checking CORS: {e}")

def set_cors():
    print("\nSetting default CORS configuration...")
    cors_configuration = {
        'CORSRules': [{
            'AllowedHeaders': ['*'],
            'AllowedMethods': ['GET', 'HEAD', 'PUT', 'POST', 'DELETE'],
            'AllowedOrigins': ['*'],
            'ExposeHeaders': ['ETag', 'x-amz-meta-custom-header'],
            'MaxAgeSeconds': 3000
        }]
    }
    try:
        s3.put_bucket_cors(Bucket=S3_BUCKET_NAME, CORSConfiguration=cors_configuration)
        print("CORS configuration updated successfully.")
    except Exception as e:
        print(f"Failed to set CORS: {e}")

def check_file_access():
    print("\nChecking file access...")
    try:
        # List objects to find one
        response = s3.list_objects_v2(Bucket=S3_BUCKET_NAME, MaxKeys=5)
        if 'Contents' not in response:
            print("No files found in bucket.")
            return

        key = response['Contents'][0]['Key']
        print(f"Testing access for object: {key}")

        # Generate presigned URL
        url = s3.generate_presigned_url(
            'get_object',
            Params={'Bucket': S3_BUCKET_NAME, 'Key': key},
            ExpiresIn=3600
        )
        print(f"Generated URL: {url}")

        # Test URL
        r = requests.get(url)
        print(f"URL Status Code: {r.status_code}")
        print(f"Content Type: {r.headers.get('Content-Type')}")
    except Exception as e:
        print(f"Error checking file access: {e}")

if __name__ == "__main__":
    check_cors()
    # Uncomment to force set CORS if needed (I will call this if check_cors returns nothing)
    set_cors() 
    check_file_access()
