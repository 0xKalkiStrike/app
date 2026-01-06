from fastapi import FastAPI, APIRouter, HTTPException, Depends, BackgroundTasks, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone, timedelta
from passlib.context import CryptContext
import jwt
import os
import logging
import asyncio
import httpx
import ssl
from pathlib import Path
from bs4 import BeautifulSoup
from apscheduler.schedulers.asyncio import AsyncIOScheduler
import resend

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"

# Resend configuration
resend.api_key = os.environ.get('RESEND_API_KEY', '')
SENDER_EMAIL = os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# ==================== MODELS ====================

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "member"  # admin or member

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    email: EmailStr
    name: str
    role: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: User

class WebsiteCreate(BaseModel):
    name: str
    url: str
    group_id: Optional[str] = None

class Website(BaseModel):
    model_config = ConfigDict(extra="ignore")
    website_id: str
    name: str
    url: str
    group_id: Optional[str] = None
    status: str = "unknown"  # online, offline, warning
    last_check: Optional[datetime] = None
    uptime_percentage: float = 100.0
    avg_response_time: float = 0.0
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class GroupCreate(BaseModel):
    name: str
    website_ids: List[str] = []
    member_emails: List[str] = []

class Group(BaseModel):
    model_config = ConfigDict(extra="ignore")
    group_id: str
    name: str
    website_ids: List[str]
    member_emails: List[str]
    created_by: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CheckResult(BaseModel):
    model_config = ConfigDict(extra="ignore")
    check_id: str
    website_id: str
    check_type: str  # ping, uptime, load_time, seo
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    status: str  # success, warning, failure
    response_time: Optional[float] = None
    details: Dict[str, Any] = {}

class Alert(BaseModel):
    model_config = ConfigDict(extra="ignore")
    alert_id: str
    website_id: str
    website_name: str
    website_url: str
    alert_type: str
    severity: str = "medium"  # critical, high, medium, low
    message: str
    failed_checks: List[Dict[str, Any]] = []
    error_categories: List[str] = []  # connectivity, performance, security, seo, configuration
    impact_analysis: Dict[str, Any] = {}
    root_cause_analysis: Dict[str, Any] = {}
    remediation_suggestions: List[Dict[str, Any]] = []
    affected_services: List[str] = []
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resolved: bool = False
    resolved_at: Optional[datetime] = None
    resolution_time_seconds: Optional[float] = None
    notified_users: List[str] = []
    repeat_count: int = 1  # How many times this error occurred
    first_occurrence: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_occurrence: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ==================== HELPER FUNCTIONS ====================

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_access_token(data: dict, expires_delta: timedelta = timedelta(days=7)):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + expires_delta
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        user = await db.users.find_one({"email": email}, {"_id": 0, "password": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token has expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def serialize_datetime(obj: Any) -> Any:
    if isinstance(obj, datetime):
        return obj.isoformat()
    return obj

# ==================== MONITORING FUNCTIONS ====================

async def check_website_ping(url: str) -> Dict[str, Any]:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            start_time = asyncio.get_event_loop().time()
            response = await client.get(url)
            end_time = asyncio.get_event_loop().time()
            response_time = (end_time - start_time) * 1000
            
            return {
                "status": "success" if response.status_code < 500 else "failure",
                "response_time": response_time,
                "status_code": response.status_code
            }
    except Exception as e:
        import traceback
        logger.error(f"Ping check failed for {url}: {str(e)}")
        return {
            "status": "failure", 
            "response_time": None, 
            "error": str(e),
            "error_type": type(e).__name__,
            "error_details": traceback.format_exc()
        }

async def check_website_uptime(url: str) -> Dict[str, Any]:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(url)
            return {
                "status": "success" if 200 <= response.status_code < 400 else "warning",
                "accessible": True,
                "status_code": response.status_code
            }
    except Exception as e:
        import traceback
        return {
            "status": "failure", 
            "accessible": False, 
            "error": str(e),
            "error_type": type(e).__name__,
            "error_details": traceback.format_exc()
        }

async def check_website_load_time(url: str) -> Dict[str, Any]:
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            start_time = asyncio.get_event_loop().time()
            response = await client.get(url)
            end_time = asyncio.get_event_loop().time()
            load_time = (end_time - start_time) * 1000
            
            status = "success"
            if load_time > 3000:
                status = "failure"
            elif load_time > 1500:
                status = "warning"
            
            return {
                "status": status,
                "load_time": load_time,
                "threshold": "1500ms warning, 3000ms critical"
            }
    except Exception as e:
        import traceback
        return {
            "status": "failure", 
            "load_time": None, 
            "error": str(e),
            "error_type": type(e).__name__,
            "error_details": traceback.format_exc()
        }

async def check_website_seo(url: str) -> Dict[str, Any]:
    try:
        async with httpx.AsyncClient(timeout=15.0, follow_redirects=True) as client:
            response = await client.get(url)
            soup = BeautifulSoup(response.text, 'html.parser')
            
            issues = []
            checks = {}
            
            # Meta title
            title = soup.find('title')
            checks['has_title'] = title is not None
            if not title:
                issues.append("Missing meta title")
            elif len(title.string or "") > 60:
                issues.append("Title too long (>60 chars)")
            
            # Meta description
            description = soup.find('meta', attrs={'name': 'description'})
            checks['has_description'] = description is not None
            if not description:
                issues.append("Missing meta description")
            
            # SSL/HTTPS
            checks['is_https'] = url.startswith('https://')
            if not checks['is_https']:
                issues.append("Not using HTTPS")
            
            # Mobile viewport
            viewport = soup.find('meta', attrs={'name': 'viewport'})
            checks['has_viewport'] = viewport is not None
            if not viewport:
                issues.append("Missing viewport meta tag")
            
            # H1 tag
            h1 = soup.find('h1')
            checks['has_h1'] = h1 is not None
            if not h1:
                issues.append("Missing H1 tag")
            
            status = "success" if len(issues) == 0 else "warning" if len(issues) <= 2 else "failure"
            
            return {
                "status": status,
                "checks": checks,
                "issues": issues,
                "score": f"{len([v for v in checks.values() if v])}/{len(checks)}"
            }
    except Exception as e:
        import traceback
        return {
            "status": "failure", 
            "error": str(e), 
            "error_type": type(e).__name__,
            "error_details": traceback.format_exc(),
            "checks": {}, 
            "issues": []
        }

async def perform_all_checks(website: dict) -> List[CheckResult]:
    import uuid
    results = []
    
    # Ping check
    ping_result = await check_website_ping(website['url'])
    results.append(CheckResult(
        check_id=str(uuid.uuid4()),
        website_id=website['website_id'],
        check_type="ping",
        status=ping_result['status'],
        response_time=ping_result.get('response_time'),
        details=ping_result
    ))
    
    # Uptime check
    uptime_result = await check_website_uptime(website['url'])
    results.append(CheckResult(
        check_id=str(uuid.uuid4()),
        website_id=website['website_id'],
        check_type="uptime",
        status=uptime_result['status'],
        details=uptime_result
    ))
    
    # Load time check
    load_result = await check_website_load_time(website['url'])
    results.append(CheckResult(
        check_id=str(uuid.uuid4()),
        website_id=website['website_id'],
        check_type="load_time",
        status=load_result['status'],
        response_time=load_result.get('load_time'),
        details=load_result
    ))
    
    # SEO check
    seo_result = await check_website_seo(website['url'])
    results.append(CheckResult(
        check_id=str(uuid.uuid4()),
        website_id=website['website_id'],
        check_type="seo",
        status=seo_result['status'],
        details=seo_result
    ))
    
    return results

def analyze_error_context(check_results: List[CheckResult], website: dict) -> Dict[str, Any]:
    """Advanced error analysis and categorization"""
    failed_checks = [r for r in check_results if r.status in ['failure', 'warning']]
    
    # Categorize errors
    categories = set()
    error_types = []
    affected_services = []
    
    for check in failed_checks:
        error_type = check.details.get('error_type', 'Unknown')
        error_types.append(error_type)
        
        # Categorize by error type
        if error_type in ['ConnectError', 'ConnectTimeout', 'TimeoutError']:
            categories.add('connectivity')
            affected_services.append('network')
        elif error_type in ['SSLError', 'CertificateError']:
            categories.add('security')
            affected_services.append('ssl_certificate')
        elif error_type in ['HTTPError']:
            categories.add('configuration')
            affected_services.append('web_server')
        
        # Categorize by check type
        if check.check_type == 'seo':
            categories.add('seo')
        elif check.check_type in ['load_time', 'ping']:
            categories.add('performance')
    
    # Determine severity
    failure_count = len([r for r in failed_checks if r.status == 'failure'])
    warning_count = len([r for r in failed_checks if r.status == 'warning'])
    
    if failure_count >= 3:
        severity = 'critical'
    elif failure_count >= 2:
        severity = 'high'
    elif failure_count >= 1:
        severity = 'medium'
    else:
        severity = 'low'
    
    # Impact analysis
    impact = {
        'user_facing': failure_count > 0,
        'availability_impact': any(c.check_type in ['uptime', 'ping'] and c.status == 'failure' for c in failed_checks),
        'performance_impact': any(c.check_type == 'load_time' and c.response_time and c.response_time > 3000 for c in failed_checks),
        'seo_impact': any(c.check_type == 'seo' and c.status in ['failure', 'warning'] for c in failed_checks),
        'estimated_downtime': 'complete' if failure_count >= 3 else 'partial' if failure_count >= 2 else 'none'
    }
    
    return {
        'categories': list(categories),
        'severity': severity,
        'error_types': error_types,
        'affected_services': list(set(affected_services)),
        'impact': impact
    }

def generate_root_cause_analysis(failed_checks: List[CheckResult]) -> Dict[str, Any]:
    """Generate intelligent root cause analysis"""
    root_causes = []
    confidence_scores = {}
    
    # Analyze error patterns
    error_types = [c.details.get('error_type', '') for c in failed_checks]
    error_messages = [c.details.get('error', '') for c in failed_checks]
    
    # DNS/Connectivity issues
    if any('Name or service not known' in str(e) for e in error_messages):
        root_causes.append({
            'category': 'DNS Resolution Failure',
            'description': 'The domain name cannot be resolved to an IP address',
            'likely_causes': [
                'DNS server is down or unreachable',
                'Domain name does not exist or has expired',
                'DNS propagation is still in progress',
                'Local DNS cache is corrupted'
            ],
            'confidence': 95
        })
        confidence_scores['dns'] = 95
    
    # Connection timeout issues
    if any('Timeout' in str(e) for e in error_types):
        root_causes.append({
            'category': 'Connection Timeout',
            'description': 'Server is not responding within the expected time',
            'likely_causes': [
                'Server is overloaded with requests',
                'Network congestion or slow connection',
                'Firewall blocking the connection',
                'Server process has crashed or hung'
            ],
            'confidence': 85
        })
        confidence_scores['timeout'] = 85
    
    # SSL/Certificate issues
    if any('SSL' in str(e) for e in error_types):
        root_causes.append({
            'category': 'SSL/TLS Certificate Error',
            'description': 'SSL certificate validation failed',
            'likely_causes': [
                'Certificate has expired',
                'Certificate is self-signed or untrusted',
                'Certificate chain is incomplete',
                'Certificate does not match the domain'
            ],
            'confidence': 90
        })
        confidence_scores['ssl'] = 90
    
    # Performance degradation
    load_time_checks = [c for c in failed_checks if c.check_type == 'load_time']
    if load_time_checks:
        avg_load = sum(c.response_time for c in load_time_checks if c.response_time) / len(load_time_checks)
        if avg_load > 5000:
            root_causes.append({
                'category': 'Severe Performance Degradation',
                'description': f'Average load time is {avg_load:.0f}ms (expected <1500ms)',
                'likely_causes': [
                    'Database query optimization needed',
                    'Server resources exhausted (CPU/Memory)',
                    'Large unoptimized assets being loaded',
                    'CDN misconfiguration or unavailability'
                ],
                'confidence': 80
            })
            confidence_scores['performance'] = 80
    
    # SEO issues
    seo_checks = [c for c in failed_checks if c.check_type == 'seo']
    if seo_checks:
        issues = []
        for check in seo_checks:
            if check.details.get('issues'):
                issues.extend(check.details['issues'])
        
        if issues:
            root_causes.append({
                'category': 'SEO Configuration Issues',
                'description': f'{len(issues)} SEO issues detected',
                'likely_causes': issues[:5],  # Top 5 issues
                'confidence': 70
            })
            confidence_scores['seo'] = 70
    
    return {
        'root_causes': root_causes,
        'confidence_scores': confidence_scores,
        'primary_cause': root_causes[0] if root_causes else None
    }

def generate_remediation_suggestions(failed_checks: List[CheckResult], root_cause: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Generate actionable remediation suggestions"""
    suggestions = []
    
    error_types = [c.details.get('error_type', '') for c in failed_checks]
    
    # DNS issues
    if any('Name or service not known' in c.details.get('error', '') for c in failed_checks):
        suggestions.append({
            'priority': 'critical',
            'title': 'Verify DNS Configuration',
            'steps': [
                'Check if domain is registered and not expired',
                'Verify DNS records are correctly configured (A, AAAA, CNAME)',
                'Test DNS resolution: `nslookup yourdomain.com`',
                'Clear DNS cache: `sudo systemd-resolve --flush-caches`',
                'Wait 24-48 hours for DNS propagation if recently changed'
            ],
            'estimated_time': '15-30 minutes',
            'documentation': 'https://developers.google.com/speed/docs/insights/Server'
        })
    
    # Connection timeout
    if any('Timeout' in str(e) for e in error_types):
        suggestions.append({
            'priority': 'high',
            'title': 'Resolve Connection Timeouts',
            'steps': [
                'Check server status and resource usage (CPU, RAM, disk)',
                'Review server logs for errors: `/var/log/nginx/error.log` or similar',
                'Verify firewall rules allow incoming connections',
                'Test connection from different locations',
                'Consider scaling server resources if consistently overloaded'
            ],
            'estimated_time': '20-45 minutes',
            'documentation': 'https://www.nginx.com/blog/tuning-nginx/'
        })
    
    # SSL issues
    if any('SSL' in str(e) for e in error_types):
        suggestions.append({
            'priority': 'critical',
            'title': 'Fix SSL Certificate Issues',
            'steps': [
                'Check certificate expiration: `openssl s_client -connect yourdomain.com:443`',
                'Renew certificate if expired (Let\'s Encrypt: `certbot renew`)',
                'Verify certificate chain is complete',
                'Ensure certificate matches domain name',
                'Test SSL configuration: https://www.ssllabs.com/ssltest/'
            ],
            'estimated_time': '10-20 minutes',
            'documentation': 'https://letsencrypt.org/docs/'
        })
    
    # Performance issues
    load_checks = [c for c in failed_checks if c.check_type == 'load_time' and c.response_time]
    if load_checks:
        avg_time = sum(c.response_time for c in load_checks) / len(load_checks)
        if avg_time > 3000:
            suggestions.append({
                'priority': 'high',
                'title': 'Optimize Website Performance',
                'steps': [
                    'Enable caching (browser, server, CDN)',
                    'Optimize and compress images',
                    'Minify CSS, JavaScript, and HTML',
                    'Enable gzip/brotli compression',
                    'Use a CDN for static assets',
                    'Optimize database queries and add indexes'
                ],
                'estimated_time': '1-3 hours',
                'documentation': 'https://web.dev/performance/'
            })
    
    # SEO issues
    seo_checks = [c for c in failed_checks if c.check_type == 'seo']
    if seo_checks:
        suggestions.append({
            'priority': 'medium',
            'title': 'Fix SEO Issues',
            'steps': [
                'Add missing meta tags (title, description, viewport)',
                'Implement HTTPS if not already enabled',
                'Add H1 tag to main content',
                'Optimize meta description (150-160 characters)',
                'Add Open Graph and Twitter Card tags',
                'Submit sitemap to search engines'
            ],
            'estimated_time': '30-60 minutes',
            'documentation': 'https://developers.google.com/search/docs/beginner/seo-starter-guide'
        })
    
    return sorted(suggestions, key=lambda x: {'critical': 0, 'high': 1, 'medium': 2, 'low': 3}[x['priority']])

async def create_alert_and_notify(website: dict, check_results: List[CheckResult]):
    import uuid
    
    failed_checks = [r for r in check_results if r.status in ['failure', 'warning']]
    if not failed_checks:
        return
    
    # Perform advanced error analysis
    analysis = analyze_error_context(check_results, website)
    root_cause = generate_root_cause_analysis(failed_checks)
    remediations = generate_remediation_suggestions(failed_checks, root_cause)
    
    # Create alert with detailed check information
    alert_messages = []
    failed_checks_data = []
    
    for check in failed_checks:
        alert_messages.append(f"{check.check_type.upper()}: {check.status} - {check.details.get('error', 'Issues detected')}")
        failed_checks_data.append({
            "check_id": check.check_id,
            "check_type": check.check_type,
            "status": check.status,
            "timestamp": check.timestamp.isoformat(),
            "response_time": check.response_time,
            "details": check.details
        })
    
    now = datetime.now(timezone.utc)
    
    alert = Alert(
        alert_id=str(uuid.uuid4()),
        website_id=website['website_id'],
        website_name=website['name'],
        website_url=website['url'],
        alert_type="monitoring",
        severity=analysis['severity'],
        message=" | ".join(alert_messages),
        failed_checks=failed_checks_data,
        error_categories=analysis['categories'],
        impact_analysis=analysis['impact'],
        root_cause_analysis=root_cause,
        remediation_suggestions=remediations,
        affected_services=analysis['affected_services'],
        notified_users=[],
        first_occurrence=now,
        last_occurrence=now
    )
    
    alert_dict = alert.model_dump()
    alert_dict['timestamp'] = alert_dict['timestamp'].isoformat()
    alert_dict['first_occurrence'] = alert_dict['first_occurrence'].isoformat()
    alert_dict['last_occurrence'] = alert_dict['last_occurrence'].isoformat()
    if alert_dict.get('resolved_at'):
        alert_dict['resolved_at'] = alert_dict['resolved_at'].isoformat()
    
    await db.alerts.insert_one(alert_dict)
    
    # Get users to notify
    users_to_notify = []
    if website.get('group_id'):
        group = await db.groups.find_one({"group_id": website['group_id']}, {"_id": 0})
        if group:
            users_to_notify = group.get('member_emails', [])
    else:
        # Notify the creator
        users_to_notify = [website['created_by']]
    
    # Send email notifications
    if resend.api_key and users_to_notify:
        for email in users_to_notify:
            try:
                # Generate remediation steps HTML
                remediation_html = ""
                if remediations:
                    remediation_html = "<h3>Recommended Actions:</h3><ol>"
                    for rem in remediations[:3]:  # Top 3 suggestions
                        remediation_html += f"<li><strong>{rem['title']}</strong> (Priority: {rem['priority'].upper()})<ul>"
                        for step in rem['steps'][:3]:
                            remediation_html += f"<li>{step}</li>"
                        remediation_html += "</ul></li>"
                    remediation_html += "</ol>"
                
                html_content = f"""
                <html>
                <body style="font-family: Arial, sans-serif; padding: 20px; background-color: #f8fafc;">
                    <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 8px; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                        <h2 style="color: #F43F5E; margin-top: 0;">🚨 Website Alert: {website['name']}</h2>
                        <div style="background: #fee; border-left: 4px solid #F43F5E; padding: 12px; margin: 16px 0;">
                            <strong>Severity:</strong> {analysis['severity'].upper()}<br>
                            <strong>URL:</strong> {website['url']}<br>
                            <strong>Alert Time:</strong> {alert.timestamp.strftime('%Y-%m-%d %H:%M:%S UTC')}
                        </div>
                        <h3>Issues Detected:</h3>
                        <ul>
                            {''.join([f"<li>{msg}</li>" for msg in alert_messages])}
                        </ul>
                        {remediation_html}
                        <div style="margin-top: 20px; padding: 12px; background: #f1f5f9; border-radius: 4px;">
                            <p style="margin: 0; font-size: 14px; color: #64748b;">
                                Please check your monitoring dashboard for complete error details, stack traces, and troubleshooting guidance.
                            </p>
                        </div>
                    </div>
                </body>
                </html>
                """
                
                await asyncio.to_thread(
                    resend.Emails.send,
                    {
                        "from": SENDER_EMAIL,
                        "to": [email],
                        "subject": f"[{analysis['severity'].upper()}] Alert: {website['name']} - {len(failed_checks)} Issues Detected",
                        "html": html_content
                    }
                )
                logger.info(f"Alert email sent to {email} for website {website['name']}")
            except Exception as e:
                logger.error(f"Failed to send email to {email}: {str(e)}")

async def run_monitoring_checks():
    logger.info("Starting scheduled monitoring checks...")
    try:
        # Process websites in batches of 50 for better performance
        batch_size = 50
        skip = 0
        
        while True:
            websites = await db.websites.find(
                {},
                {"_id": 0}
            ).skip(skip).limit(batch_size).to_list(batch_size)
            
            if not websites:
                break
            
            for website in websites:
                try:
                    check_results = await perform_all_checks(website)
                    
                    # Save check results
                    for result in check_results:
                        result_dict = result.model_dump()
                        result_dict['timestamp'] = result_dict['timestamp'].isoformat()
                        await db.checks.insert_one(result_dict)
                    
                    # Calculate overall status with intelligent logic
                    # Priority: Critical failures > Performance failures > Everything else is online
                    critical_checks = [r for r in check_results if r.check_type in ['ping', 'uptime']]
                    critical_failures = [r for r in critical_checks if r.status == 'failure']
                    
                    performance_checks = [r for r in check_results if r.check_type == 'load_time']
                    performance_failures = [r for r in performance_checks if r.status == 'failure']
                    performance_warnings = [r for r in performance_checks if r.status == 'warning']
                    
                    # Determine status
                    if critical_failures:
                        # Site is unreachable
                        overall_status = 'offline'
                    elif performance_failures:
                        # Site has severe performance issues (>3000ms)
                        overall_status = 'warning'
                    elif performance_warnings:
                        # Site has moderate performance issues (1500-3000ms) - still mark as warning for visibility
                        overall_status = 'warning'
                    else:
                        # Site is operational (SEO warnings don't affect status)
                        overall_status = 'online'
                    
                    # Calculate average response time
                    response_times = [r.response_time for r in check_results if r.response_time]
                    avg_response = sum(response_times) / len(response_times) if response_times else 0
                    
                    # Calculate uptime percentage based on recent checks
                    recent_checks = await db.checks.find(
                        {
                            "website_id": website['website_id'],
                            "check_type": {"$in": ["ping", "uptime"]}
                        },
                        {"_id": 0, "status": 1}  # Only fetch status field
                    ).sort("timestamp", -1).limit(100).to_list(100)
                    
                    if recent_checks:
                        successful_checks = len([c for c in recent_checks if c.get('status') == 'success'])
                        uptime_percentage = (successful_checks / len(recent_checks)) * 100
                    else:
                        uptime_percentage = 100.0
                    
                    # Update website status
                    await db.websites.update_one(
                        {"website_id": website['website_id']},
                        {"$set": {
                            "status": overall_status,
                            "last_check": datetime.now(timezone.utc).isoformat(),
                            "avg_response_time": avg_response,
                            "uptime_percentage": uptime_percentage
                        }}
                    )
                    
                    # Create alerts if necessary
                    if overall_status in ['offline', 'warning']:
                        await create_alert_and_notify(website, check_results)
                    
                    logger.info(f"Checked website {website['name']}: {overall_status}")
                except Exception as e:
                    logger.error(f"Error checking website {website.get('name', 'unknown')}: {str(e)}")
            
            skip += batch_size
        
        logger.info("Completed monitoring checks")
    except Exception as e:
        logger.error(f"Error in monitoring checks: {str(e)}")

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserRegister):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_dict = {
        "email": user_data.email,
        "password": hash_password(user_data.password),
        "name": user_data.name,
        "role": user_data.role,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.users.insert_one(user_dict)
    
    token = create_access_token(data={"sub": user_data.email})
    user = User(email=user_data.email, name=user_data.name, role=user_data.role)
    
    return TokenResponse(access_token=token, token_type="bearer", user=user)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email})
    if not user or not verify_password(user_data.password, user['password']):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    token = create_access_token(data={"sub": user_data.email})
    user_obj = User(
        email=user['email'],
        name=user['name'],
        role=user['role']
    )
    
    return TokenResponse(access_token=token, token_type="bearer", user=user_obj)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: dict = Depends(get_current_user)):
    return User(**current_user)

# ==================== WEBSITE ROUTES ====================

@api_router.post("/websites", response_model=Website)
async def create_website(website_data: WebsiteCreate, current_user: dict = Depends(get_current_user)):
    import uuid
    
    website = Website(
        website_id=str(uuid.uuid4()),
        name=website_data.name,
        url=website_data.url,
        group_id=website_data.group_id,
        created_by=current_user['email']
    )
    
    website_dict = website.model_dump()
    website_dict['created_at'] = website_dict['created_at'].isoformat()
    if website_dict['last_check']:
        website_dict['last_check'] = website_dict['last_check'].isoformat()
    
    await db.websites.insert_one(website_dict)
    return website

@api_router.get("/websites", response_model=List[Website])
async def get_websites(
    skip: int = 0,
    limit: int = 100,
    current_user: dict = Depends(get_current_user)
):
    # Limit to reasonable page size
    limit = min(limit, 100)
    
    if current_user['role'] == 'admin':
        websites = await db.websites.find(
            {},
            {"_id": 0}
        ).skip(skip).limit(limit).to_list(limit)
    else:
        websites = await db.websites.find(
            {"created_by": current_user['email']},
            {"_id": 0}
        ).skip(skip).limit(limit).to_list(limit)
    
    for website in websites:
        if isinstance(website.get('created_at'), str):
            website['created_at'] = datetime.fromisoformat(website['created_at'])
        if website.get('last_check') and isinstance(website['last_check'], str):
            website['last_check'] = datetime.fromisoformat(website['last_check'])
    
    return websites

@api_router.get("/websites/{website_id}", response_model=Website)
async def get_website(website_id: str, current_user: dict = Depends(get_current_user)):
    website = await db.websites.find_one({"website_id": website_id}, {"_id": 0})
    if not website:
        raise HTTPException(status_code=404, detail="Website not found")
    
    if isinstance(website.get('created_at'), str):
        website['created_at'] = datetime.fromisoformat(website['created_at'])
    if website.get('last_check') and isinstance(website['last_check'], str):
        website['last_check'] = datetime.fromisoformat(website['last_check'])
    
    return Website(**website)

@api_router.delete("/websites/{website_id}")
async def delete_website(website_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.websites.delete_one({"website_id": website_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Website not found")
    return {"message": "Website deleted successfully"}

@api_router.post("/websites/{website_id}/check")
async def manual_check_website(website_id: str, background_tasks: BackgroundTasks, current_user: dict = Depends(get_current_user)):
    website = await db.websites.find_one({"website_id": website_id}, {"_id": 0})
    if not website:
        raise HTTPException(status_code=404, detail="Website not found")
    
    # Perform check in background
    async def perform_check():
        check_results = await perform_all_checks(website)
        
        # Save check results
        for result in check_results:
            result_dict = result.model_dump()
            result_dict['timestamp'] = result_dict['timestamp'].isoformat()
            await db.checks.insert_one(result_dict)
        
        # Calculate overall status with intelligent logic
        critical_checks = [r for r in check_results if r.check_type in ['ping', 'uptime']]
        critical_failures = [r for r in critical_checks if r.status == 'failure']
        
        performance_checks = [r for r in check_results if r.check_type == 'load_time']
        performance_failures = [r for r in performance_checks if r.status == 'failure']
        performance_warnings = [r for r in performance_checks if r.status == 'warning']
        
        if critical_failures:
            overall_status = 'offline'
        elif performance_failures:
            overall_status = 'warning'
        elif performance_warnings:
            overall_status = 'warning'
        else:
            overall_status = 'online'
        
        # Calculate average response time
        response_times = [r.response_time for r in check_results if r.response_time]
        avg_response = sum(response_times) / len(response_times) if response_times else 0
        
        # Calculate uptime percentage
        recent_checks = await db.checks.find(
            {
                "website_id": website['website_id'],
                "check_type": {"$in": ["ping", "uptime"]}
            },
            {"_id": 0, "status": 1}  # Only fetch status field
        ).sort("timestamp", -1).limit(100).to_list(100)
        
        if recent_checks:
            successful_checks = len([c for c in recent_checks if c.get('status') == 'success'])
            uptime_percentage = (successful_checks / len(recent_checks)) * 100
        else:
            uptime_percentage = 100.0
        
        # Update website status
        await db.websites.update_one(
            {"website_id": website['website_id']},
            {"$set": {
                "status": overall_status,
                "last_check": datetime.now(timezone.utc).isoformat(),
                "avg_response_time": avg_response,
                "uptime_percentage": uptime_percentage
            }}
        )
        
        # Create alerts if necessary
        if overall_status in ['offline', 'warning']:
            await create_alert_and_notify(website, check_results)
    
    background_tasks.add_task(perform_check)
    return {"message": "Check initiated"}

@api_router.get("/websites/{website_id}/checks")
async def get_website_checks(website_id: str, limit: int = 100, current_user: dict = Depends(get_current_user)):
    checks = await db.checks.find(
        {"website_id": website_id},
        {"_id": 0}
    ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    for check in checks:
        if isinstance(check.get('timestamp'), str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    
    return checks

# ==================== GROUP ROUTES ====================

@api_router.post("/groups", response_model=Group)
async def create_group(group_data: GroupCreate, current_user: dict = Depends(get_current_user)):
    import uuid
    
    group = Group(
        group_id=str(uuid.uuid4()),
        name=group_data.name,
        website_ids=group_data.website_ids,
        member_emails=group_data.member_emails,
        created_by=current_user['email']
    )
    
    group_dict = group.model_dump()
    group_dict['created_at'] = group_dict['created_at'].isoformat()
    
    await db.groups.insert_one(group_dict)
    return group

@api_router.get("/groups", response_model=List[Group])
async def get_groups(current_user: dict = Depends(get_current_user)):
    if current_user['role'] == 'admin':
        groups = await db.groups.find({}, {"_id": 0}).to_list(1000)
    else:
        groups = await db.groups.find(
            {"$or": [
                {"created_by": current_user['email']},
                {"member_emails": current_user['email']}
            ]},
            {"_id": 0}
        ).to_list(1000)
    
    for group in groups:
        if isinstance(group.get('created_at'), str):
            group['created_at'] = datetime.fromisoformat(group['created_at'])
    
    return groups

@api_router.get("/groups/{group_id}", response_model=Group)
async def get_group(group_id: str, current_user: dict = Depends(get_current_user)):
    group = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")
    
    if isinstance(group.get('created_at'), str):
        group['created_at'] = datetime.fromisoformat(group['created_at'])
    
    return Group(**group)

@api_router.put("/groups/{group_id}", response_model=Group)
async def update_group(group_id: str, group_data: GroupCreate, current_user: dict = Depends(get_current_user)):
    result = await db.groups.update_one(
        {"group_id": group_id},
        {"$set": {
            "name": group_data.name,
            "website_ids": group_data.website_ids,
            "member_emails": group_data.member_emails
        }}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Group not found")
    
    group = await db.groups.find_one({"group_id": group_id}, {"_id": 0})
    if isinstance(group.get('created_at'), str):
        group['created_at'] = datetime.fromisoformat(group['created_at'])
    
    return Group(**group)

@api_router.delete("/groups/{group_id}")
async def delete_group(group_id: str, current_user: dict = Depends(get_current_user)):
    result = await db.groups.delete_one({"group_id": group_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Group not found")
    return {"message": "Group deleted successfully"}

# ==================== ALERT ROUTES ====================

@api_router.get("/alerts")
async def get_alerts(limit: int = 100, current_user: dict = Depends(get_current_user)):
    # Limit to reasonable size
    limit = min(limit, 200)
    
    # Use projection to fetch only needed fields for list view
    projection = {
        "_id": 0,
        "alert_id": 1,
        "website_id": 1,
        "website_name": 1,
        "website_url": 1,
        "severity": 1,
        "message": 1,
        "timestamp": 1,
        "resolved": 1,
        "resolved_at": 1,
        "resolution_time_seconds": 1,
        "error_categories": 1,
        "failed_checks": 1,
        "impact_analysis": 1,
        "root_cause_analysis": 1,
        "remediation_suggestions": 1
    }
    
    if current_user['role'] == 'admin':
        alerts = await db.alerts.find(
            {},
            projection
        ).sort("timestamp", -1).limit(limit).to_list(limit)
    else:
        alerts = await db.alerts.find(
            {"notified_users": current_user['email']},
            projection
        ).sort("timestamp", -1).limit(limit).to_list(limit)
    
    for alert in alerts:
        if isinstance(alert.get('timestamp'), str):
            alert['timestamp'] = datetime.fromisoformat(alert['timestamp'])
        if alert.get('resolved_at') and isinstance(alert['resolved_at'], str):
            alert['resolved_at'] = datetime.fromisoformat(alert['resolved_at'])
    
    return alerts

@api_router.patch("/alerts/{alert_id}/resolve")
async def resolve_alert(alert_id: str, current_user: dict = Depends(get_current_user)):
    alert = await db.alerts.find_one({"alert_id": alert_id}, {"_id": 0})
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    resolved_at = datetime.now(timezone.utc)
    
    # Calculate resolution time
    if isinstance(alert.get('timestamp'), str):
        created_at = datetime.fromisoformat(alert['timestamp'])
    else:
        created_at = alert['timestamp']
    
    resolution_time = (resolved_at - created_at).total_seconds()
    
    result = await db.alerts.update_one(
        {"alert_id": alert_id},
        {"$set": {
            "resolved": True,
            "resolved_at": resolved_at.isoformat(),
            "resolution_time_seconds": resolution_time
        }}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Alert not found")
    
    return {
        "message": "Alert resolved",
        "resolution_time_seconds": resolution_time,
        "resolution_time_formatted": f"{int(resolution_time // 60)}m {int(resolution_time % 60)}s"
    }

# ==================== SETTINGS ROUTES ====================

@api_router.get("/settings/email")
async def get_email_settings(current_user: dict = Depends(get_current_user)):
    """Get current email notification settings"""
    if current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Only admins can view email settings")
    
    return {
        "resend_api_key_configured": bool(os.environ.get('RESEND_API_KEY')),
        "sender_email": os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')
    }

@api_router.post("/settings/email")
async def update_email_settings(
    resend_api_key: str = None,
    sender_email: str = None,
    current_user: dict = Depends(get_current_user)
):
    """Update email notification settings"""
    if current_user['role'] != 'admin':
        raise HTTPException(status_code=403, detail="Only admins can update email settings")
    
    # Update environment file
    env_path = ROOT_DIR / '.env'
    
    try:
        # Read current .env file
        env_lines = []
        if env_path.exists():
            with open(env_path, 'r') as f:
                env_lines = f.readlines()
        
        # Update or add keys
        updated_lines = []
        resend_key_found = False
        sender_email_found = False
        
        for line in env_lines:
            if line.startswith('RESEND_API_KEY='):
                if resend_api_key is not None:
                    updated_lines.append(f'RESEND_API_KEY="{resend_api_key}"\n')
                    resend_key_found = True
                else:
                    updated_lines.append(line)
                    resend_key_found = True
            elif line.startswith('SENDER_EMAIL='):
                if sender_email is not None:
                    updated_lines.append(f'SENDER_EMAIL="{sender_email}"\n')
                    sender_email_found = True
                else:
                    updated_lines.append(line)
                    sender_email_found = True
            else:
                updated_lines.append(line)
        
        # Add keys if not found
        if not resend_key_found and resend_api_key is not None:
            updated_lines.append(f'RESEND_API_KEY="{resend_api_key}"\n')
        if not sender_email_found and sender_email is not None:
            updated_lines.append(f'SENDER_EMAIL="{sender_email}"\n')
        
        # Write back to file
        with open(env_path, 'w') as f:
            f.writelines(updated_lines)
        
        # Update runtime environment variables
        if resend_api_key is not None:
            os.environ['RESEND_API_KEY'] = resend_api_key
            resend.api_key = resend_api_key
        if sender_email is not None:
            os.environ['SENDER_EMAIL'] = sender_email
        
        logger.info(f"Email settings updated by {current_user['email']}")
        
        return {
            "message": "Email settings updated successfully",
            "resend_api_key_configured": bool(resend_api_key or os.environ.get('RESEND_API_KEY')),
            "sender_email": sender_email or os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev')
        }
    except Exception as e:
        logger.error(f"Failed to update email settings: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to update settings: {str(e)}")

@api_router.post("/settings/email/test")
async def test_email_notification(
    test_email: str,
    current_user: dict = Depends(get_current_user)
):
    """Send a test email notification"""
    if not os.environ.get('RESEND_API_KEY'):
        raise HTTPException(status_code=400, detail="Resend API key not configured")
    
    try:
        html_content = f"""
        <html>
        <body style="font-family: Arial, sans-serif; padding: 20px; background-color: #f8fafc;">
            <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 8px; padding: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
                <h2 style="color: #6366f1; margin-top: 0;">✅ Test Email Notification</h2>
                <p>This is a test email from <strong>Web Watchdog</strong> monitoring system.</p>
                <p>If you're seeing this, your email notifications are configured correctly!</p>
                <div style="margin-top: 20px; padding: 12px; background: #f1f5f9; border-radius: 4px;">
                    <p style="margin: 0; font-size: 14px; color: #64748b;">
                        Sent by: {current_user['name']} ({current_user['email']})
                    </p>
                </div>
            </div>
        </body>
        </html>
        """
        
        await asyncio.to_thread(
            resend.Emails.send,
            {
                "from": os.environ.get('SENDER_EMAIL', 'onboarding@resend.dev'),
                "to": [test_email],
                "subject": "Test Email - Web Watchdog Monitoring",
                "html": html_content
            }
        )
        
        logger.info(f"Test email sent to {test_email} by {current_user['email']}")
        return {"message": f"Test email sent successfully to {test_email}"}
    except Exception as e:
        logger.error(f"Failed to send test email: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to send test email: {str(e)}")

# ==================== STATS ROUTES ====================

@api_router.get("/stats/dashboard")
async def get_dashboard_stats(current_user: dict = Depends(get_current_user)):
    if current_user['role'] == 'admin':
        total_websites = await db.websites.count_documents({})
        websites = await db.websites.find({}, {"_id": 0}).to_list(1000)
    else:
        total_websites = await db.websites.count_documents({"created_by": current_user['email']})
        websites = await db.websites.find({"created_by": current_user['email']}, {"_id": 0}).to_list(1000)
    
    online_count = len([w for w in websites if w.get('status') == 'online'])
    offline_count = len([w for w in websites if w.get('status') == 'offline'])
    warning_count = len([w for w in websites if w.get('status') == 'warning'])
    
    total_alerts = await db.alerts.count_documents({"resolved": False})
    
    return {
        "total_websites": total_websites,
        "online": online_count,
        "offline": offline_count,
        "warning": warning_count,
        "unresolved_alerts": total_alerts
    }

# Include router
app.include_router(api_router)

# Middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Scheduler
scheduler = AsyncIOScheduler()

@app.on_event("startup")
async def startup_event():
    scheduler.add_job(run_monitoring_checks, 'interval', minutes=15, id='monitoring_checks')
    scheduler.start()
    logger.info("Scheduler started - monitoring checks every 15 minutes")

@app.on_event("shutdown")
async def shutdown_event():
    scheduler.shutdown()
    client.close()
    logger.info("Application shutdown")
